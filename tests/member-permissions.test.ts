import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { validate, type Member } from '../src/model.ts';
import { beltHistoryAfter } from '../src/belts.ts';

const legacy = readFileSync(
  'tests/fixtures/firestore-pr3-live-baseline.rules',
  'utf8',
);
const current = readFileSync('firestore.rules', 'utf8');
const nextRelease = readFileSync('docs/firestore-test-release.rules', 'utf8');
const replacement = readFileSync(
  'docs/firestore-members-replacement.rules',
  'utf8',
);
function memberSection(rules: string) {
  const marker = '    match /members/{id} {';
  assert.equal(rules.split(marker).length, 2);
  const start = rules.indexOf(marker);
  const end = rules.indexOf('    match /trainers/{id} {', start);
  assert.ok(end > start);
  return {
    before: rules.slice(0, start),
    block: rules.slice(start, end),
    after: rules.slice(end),
  };
}
const original = memberSection(legacy);
const patched = readFileSync('docs/firestore-pr3-members-only.rules', 'utf8');
const purple = { color: 'purple', since: '2024-08-01' } as const;
const blue = { color: 'blue', since: '2025-01-01' } as const;
const member = (id: string, bjjBelt: Member['bjjBelt'] = null): Member => ({
  id,
  name: 'Testperson',
  email: '',
  joined: '2025-01-01',
  revision: 0,
  bjjBelt,
  beltHistory: [],
});

test('next test release keeps the already repaired member block byte-identical and matches the RC elsewhere', () => {
  assert.equal(memberSection(nextRelease).block, memberSection(patched).block);
  const globalBelt = current
    .split('\n')
    .find((line) => line.trim().startsWith('function belt(v)'))!;
  const expected = current
    .replace(globalBelt + '\n', '')
    .replace(memberSection(current).block, memberSection(patched).block);
  assert.equal(nextRelease, expected);
});

// Exercise the browser's actual validation, get/set transaction and revision 0 -> 1.
async function saveLikeApp(db: Firestore, value: Member) {
  validate('members', value);
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'members', value.id);
    const old = await tx.get(ref);
    assert.equal(old.exists() ? old.data().revision : 0, value.revision);
    tx.set(ref, { ...value, revision: value.revision + 1 });
  });
}

test('manual replacement preserves every byte outside members and matches current member validation', () => {
  assert.equal(
    createHash('sha256').update(legacy).digest('hex'),
    'dda1a1f61461ffcde65c5d120a77571ff0c5e9d10364c5d27962fd4041f2199c',
  );
  const localBelt = replacement
    .split('\n')
    .find((line) => line.trim().startsWith('function belt(v)'));
  assert.ok(localBelt);
  const globalBelt = current
    .split('\n')
    .find((line) => line.trim().startsWith('function belt(v)'));
  assert.equal(localBelt.trim(), globalBelt?.trim());
  assert.equal(
    replacement.replace(localBelt + '\n', ''),
    memberSection(current).block,
  );
  assert.equal(memberSection(patched).before, original.before);
  assert.equal(memberSection(patched).after, original.after);
  assert.equal(patched, original.before + replacement + original.after);
  // The live export may omit its final newline. Preserve that byte too.
  const withoutNewline = memberSection(legacy.replace(/\n$/, ''));
  const patchedWithoutNewline =
    withoutNewline.before + replacement + withoutNewline.after;
  assert.equal(patchedWithoutNewline, patched.replace(/\n$/, ''));
});

for (const [name, rules] of [
  ['live PR3 baseline rules', legacy],
  ['live PR3 rules with only members replaced', patched],
  ['current mobile branch rules', current],
  ['next test release with previously repaired members preserved', nextRelease],
] as const) {
  describe(name, () => {
    let env: RulesTestEnvironment;
    const client = (uid = 'trainer', verified = true) =>
      env.authenticatedContext(uid, { email_verified: verified }).firestore();
    before(async () => {
      env = await initializeTestEnvironment({
        projectId: 'demo-buddy-gym',
        firestore: { host: '127.0.0.1', port: 8185, rules },
      });
      // This API connects exclusively to the local demo emulator.
      await env.clearFirestore();
      await env.withSecurityRulesDisabled(async (context) => {
        for (const [id, role, active] of [
          ['admin', 'admin', true],
          ['trainer', 'trainer', true],
          ['inactive', 'trainer', false],
          ['invalid-role', 'member', true],
        ] as const) {
          await setDoc(doc(context.firestore(), 'users', id), {
            trainerId: id,
            role,
            active,
          });
        }
      });
    });
    after(async () => env?.cleanup());

    test('unrelated training, attendance, incident and private-collection protections remain enforced', async () => {
      const admin = client('admin'),
        coach = client();
      const training = {
        id: 'unrelated-training',
        name: 'Test MMA',
        day: 0,
        start: '18:00',
        end: '19:00',
        active: true,
        trainerIds: [],
        revision: 1,
      };
      await assertSucceeds(
        setDoc(doc(admin, 'trainings', training.id), training),
      );
      await assertFails(
        updateDoc(doc(coach, 'trainings', training.id), {
          name: 'Stolen',
          revision: 2,
        }),
      );
      const attendance = {
        id: 'unrelated-training_2026-10-26',
        trainingId: training.id,
        date: '2026-10-26',
        memberIds: [],
        trainingName: training.name,
        start: training.start,
        end: training.end,
        revision: 1,
      };
      await assertSucceeds(
        setDoc(doc(coach, 'attendance', attendance.id), attendance),
      );
      await assertFails(
        updateDoc(doc(coach, 'attendance', attendance.id), {
          trainingName: 'Forged history',
          revision: 2,
        }),
      );
      await assertFails(
        setDoc(doc(coach, 'incidents', 'invalid'), {
          id: 'invalid',
          member: 'Testperson',
          date: '2026-10-26',
          category: 'Test',
          detail: '',
          resolved: false,
          revision: 1,
        }),
      );
      await assertFails(
        setDoc(doc(admin, 'privateSecrets', 'x'), { secret: 'x' }),
      );
    });

    if (rules === legacy || rules === patched) {
      test('members-only fix preserves PR3 paired administrator grants and self-change protection', async () => {
        const admin = client('admin');
        const batch = writeBatch(admin);
        batch.set(doc(admin, 'users', 'paired-coach'), {
          trainerId: 'paired-trainer',
          role: 'trainer',
          active: true,
        });
        batch.set(doc(admin, 'trainers', 'paired-trainer'), {
          id: 'paired-trainer',
          name: 'Paired test coach',
          email: 'paired@example.com',
          uid: 'paired-coach',
          active: true,
          role: 'trainer',
          revision: 1,
        });
        await assertSucceeds(batch.commit());
        await assertFails(
          updateDoc(doc(admin, 'users', 'admin'), { active: false }),
        );
        await assertFails(
          setDoc(doc(admin, 'users', 'unpaired'), {
            trainerId: 'missing',
            active: true,
            role: 'admin',
          }),
        );
      });
      test('members-only fix leaves PR3 discipline and invitation incompatibilities visible', async () => {
        const admin = client('admin');
        await assertFails(getDoc(doc(admin, 'invitations', 'x')));
        await assertFails(
          updateDoc(doc(admin, 'trainings', 'unrelated-training'), {
            discipline: 'mma',
            revision: 2,
          }),
        );
        await assertFails(
          updateDoc(
            doc(client(), 'attendance', 'unrelated-training_2026-10-26'),
            {
              discipline: 'mma',
              revision: 2,
            },
          ),
        );
      });
    }

    if (rules === legacy) {
      test('verified active coach can save the old five-field member', async () => {
        const { bjjBelt, beltHistory, ...oldPayload } = member('old-client');
        void bjjBelt;
        void beltHistory;
        await assertSucceeds(
          setDoc(doc(client(), 'members', oldPayload.id), {
            ...oldPayload,
            revision: 1,
          }),
        );
      });
      test('same authorized coach is rejected with the actual new no-belt payload', async () => {
        await assertFails(saveLikeApp(client(), member('new-no-belt')));
      });
      test('same authorized coach is rejected with the screenshot purple-belt payload', async () => {
        await assertFails(
          saveLikeApp(client(), {
            ...member('new-purple', purple),
            name: 'Schmutz',
          }),
        );
      });
      return;
    }

    test('coach creates a member without a belt and without an email address', async () => {
      const db = client();
      await assertSucceeds(saveLikeApp(db, member('no-belt')));
      assert.deepEqual((await getDoc(doc(db, 'members', 'no-belt'))).data(), {
        ...member('no-belt'),
        revision: 1,
      });
    });
    test('coach creates the screenshot member with purple belt and 2024-08-01 date', async () => {
      const db = client();
      await assertSucceeds(
        saveLikeApp(db, { ...member('purple', purple), name: 'Schmutz' }),
      );
      assert.deepEqual(
        (await getDoc(doc(db, 'members', 'purple'))).data()?.bjjBelt,
        purple,
      );
    });
    test('coach can rename legacy and ranked members without erasing history', async () => {
      const db = client();
      const { bjjBelt, beltHistory, ...oldMember } = member('legacy-edit');
      void bjjBelt;
      void beltHistory;
      await assertSucceeds(saveLikeApp(db, oldMember));
      await assertSucceeds(
        saveLikeApp(db, { ...oldMember, name: 'Name korrigiert', revision: 1 }),
      );
      await assertSucceeds(saveLikeApp(db, member('rename-ranked', purple)));
      await assertSucceeds(
        saveLikeApp(db, {
          ...member('rename-ranked', purple),
          name: 'Neuer Name',
          revision: 1,
        }),
      );
    });
    test('belt changes append exactly the previous belt; history cannot be erased, replaced or invented', async () => {
      const db = client();
      const ref = doc(db, 'members', 'promotion');
      await assertSucceeds(saveLikeApp(db, member('promotion', blue)));
      await assertSucceeds(
        saveLikeApp(db, {
          ...member('promotion', purple),
          beltHistory: beltHistoryAfter(blue, purple, []),
          revision: 1,
        }),
      );
      for (const change of [
        { beltHistory: [] },
        { beltHistory: [purple] },
        { beltHistory: [blue, purple] },
        { bjjBelt: null },
      ]) {
        await assertFails(updateDoc(ref, { ...change, revision: 3 }));
      }
      await assertSucceeds(updateDoc(ref, { name: 'Nur Name', revision: 3 }));
      assert.deepEqual((await getDoc(ref)).data()?.beltHistory, [blue]);
      await assertSucceeds(
        updateDoc(ref, {
          bjjBelt: null,
          beltHistory: [blue, purple],
          revision: 4,
        }),
      );
      // An older client sending a full set without history may not erase it.
      const { bjjBelt, beltHistory, ...oldClient } = member('promotion');
      void bjjBelt;
      void beltHistory;
      await assertFails(setDoc(ref, { ...oldClient, revision: 5 }));
    });
    test('invalid colors, unknown fields, nonempty initial history and wrong revisions remain blocked', async () => {
      const db = client();
      for (const [id, change] of [
        ['bad-color', { bjjBelt: { color: 'red', since: '2024-08-01' } }],
        ['bad-date', { bjjBelt: { color: 'purple', since: '01.08.2024' } }],
        ['extra-belt-key', { bjjBelt: { ...purple, privilege: 'admin' } }],
        ['bad-history', { beltHistory: [blue] }],
        ['unknown-field', { role: 'admin' }],
        ['bad-revision', { revision: 0 }],
      ] as const) {
        await assertFails(
          setDoc(doc(db, 'members', id), {
            ...member(id),
            revision: 1,
            ...change,
          }),
        );
      }
      await assertSucceeds(saveLikeApp(db, member('revision')));
      await assertFails(
        updateDoc(doc(db, 'members', 'revision'), {
          name: 'Stale',
          revision: 1,
        }),
      );
      await assertFails(deleteDoc(doc(client('admin'), 'members', 'revision')));
    });
    test('anonymous, unverified, inactive, unapproved and invalid-role clients cannot read or create members', async () => {
      let i = 0;
      for (const db of [
        env.unauthenticatedContext().firestore(),
        client('trainer', false),
        client('inactive'),
        client('unknown'),
        client('invalid-role'),
      ]) {
        await assertFails(getDoc(doc(db, 'members', 'no-belt')));
        await assertFails(saveLikeApp(db, member('denied-' + i++)));
      }
    });
    test('member fix does not allow coaches to change account grants, trainer roles or invitations', async () => {
      const db = client();
      for (const path of [
        'users/trainer',
        'trainers/trainer',
        'invitations/x',
      ]) {
        await assertFails(
          setDoc(doc(db, path), { role: 'admin', active: true }),
        );
      }
      assert.deepEqual((await getDoc(doc(db, 'users', 'trainer'))).data(), {
        trainerId: 'trainer',
        role: 'trainer',
        active: true,
      });
    });
  });
}
