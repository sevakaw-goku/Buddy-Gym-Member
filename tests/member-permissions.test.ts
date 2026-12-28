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
  type Firestore,
} from 'firebase/firestore';
import { validate, type Member } from '../src/model.ts';
import { beltHistoryAfter } from '../src/belts.ts';

const legacy = readFileSync(
  'tests/fixtures/firestore-trainer-invitations.rules',
  'utf8',
);
const current = readFileSync('firestore.rules', 'utf8');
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
const patched = original.before + replacement + original.after;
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
    'd93eef0c0bee12c6a8991d91c9f70b914ef5d324d4e140310fd4d3c9b355c9c8',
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
});

for (const [name, rules] of [
  ['legacy invitation-branch rules', legacy],
  ['legacy rules with only members replaced', patched],
  ['current mobile branch rules', current],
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
