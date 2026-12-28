import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  attendanceDraft,
  initialTrainings,
  emptyData,
  upsertLocal,
  validate,
  type Member,
  type Attendance,
} from '../src/model.ts';
import {
  memberStatistics,
  trainingRanking,
  frequentMembers,
  memberSearch,
} from '../src/statistics.ts';
import { beltHistoryAfter } from '../src/belts.ts';
import {
  attendanceDiscipline,
  trainingDiscipline,
} from '../src/disciplines.ts';
const member: Member = {
  id: 'member',
  name: 'Anna Meier',
  email: '',
  joined: '2025-01-01',
  revision: 0,
};
const trainings = initialTrainings();
function record(
  id: string,
  date: string,
  discipline: 'gi' | 'nogi' | 'mma' | 'striking' | 'kids' = 'gi',
  memberIds = ['member'],
): Attendance {
  return {
    id,
    trainingId: 'custom-training',
    date,
    discipline,
    trainingName: 'Test',
    start: '18:00',
    end: '19:00',
    memberIds,
    revision: 1,
  };
}
test('all 17 initial sessions keep their IDs and map to five separate sports', () => {
  assert.deepEqual(
    ['mma', 'striking', 'nogi', 'gi', 'kids'].map(
      (d) => trainings.filter((t) => trainingDiscipline(t) === d).length,
    ),
    [4, 4, 3, 3, 3],
  );
  assert.equal(trainingDiscipline({ name: 'BJJ Kleinkinder' }), 'kids');
  assert.equal(trainingDiscipline({ name: 'Kids Martial Arts U14' }), 'kids');
  assert.equal(trainingDiscipline({ name: 'Grappling No-Gi' }), 'nogi');
  assert.equal(trainingDiscipline({ name: 'Brazilian Jiu-Jitsu Gi' }), 'gi');
  assert.equal(trainingDiscipline({ name: 'Custom legacy session' }), null);
});
test('YTD excludes previous years and future sessions; averages use elapsed inclusive days', () => {
  const visits = [
    record('old', '2025-12-31', 'mma'),
    record('jan', '2026-01-01', 'mma'),
    record('jul', '2026-07-01', 'mma'),
    record('today', '2026-12-31', 'mma'),
    record('future', '2027-01-01', 'mma'),
  ];
  const s = memberStatistics(member, visits, trainings, '2026-12-31');
  assert.equal(s.yearTotal, 3);
  assert.equal(s.total, 3);
  assert.equal(s.start, '2026-01-01');
  assert.ok(Math.abs(s.weekly - 3 / (365 / 7)) < 1e-10);
  assert.ok(Math.abs(s.monthly - 3 / (365 / (365.2425 / 12))) < 1e-10);
});
test('new participants start at their first captured attendance; empty and very short histories stay finite', () => {
  const s = memberStatistics(
    member,
    [record('one', '2026-06-29', 'mma'), record('two', '2026-06-30', 'mma')],
    trainings,
    '2026-06-30',
  );
  assert.equal(s.start, '2026-06-29');
  assert.equal(s.weekly, 2);
  assert.equal(s.monthly, 2);
  const none = memberStatistics(member, [], trainings, '2026-06-30');
  assert.equal(none.yearTotal, 0);
  assert.equal(none.weekly, 0);
  assert.equal(none.monthly, 0);
});
test('shared BJJ belt changes Gi/No-Gi averages, retains year count and does not affect MMA or Kids basis', () => {
  const withBelt = {
    ...member,
    bjjBelt: { color: 'blue' as const, since: '2026-05-01' },
  };
  const visits = [
    record('prior', '2025-11-01', 'gi'),
    record('g1', '2026-01-01', 'gi'),
    record('n1', '2026-02-01', 'nogi'),
    record('g2', '2026-05-01', 'gi'),
    record('n2', '2026-05-02', 'nogi'),
    record('m1', '2026-01-01', 'mma'),
    record('k1', '2026-01-01', 'kids'),
  ];
  const gi = memberStatistics(withBelt, visits, trainings, '2026-06-30', 'gi'),
    nogi = memberStatistics(withBelt, visits, trainings, '2026-06-30', 'nogi');
  assert.equal(gi.start, '2026-05-01');
  assert.equal(nogi.start, gi.start);
  assert.equal(gi.total, 1);
  assert.equal(gi.yearTotal, 2);
  assert.equal(nogi.total, 1);
  assert.equal(
    memberStatistics(withBelt, visits, trainings, '2026-06-30', 'bjj').total,
    2,
  );
  assert.equal(
    memberStatistics(withBelt, visits, trainings, '2026-06-30', 'mma').start,
    '2026-01-01',
  );
  assert.equal(
    memberStatistics(withBelt, visits, trainings, '2026-06-30', 'kids').basis,
    'year',
  );
  const oldBelt = {
    ...withBelt,
    bjjBelt: { color: 'blue' as const, since: '2025-10-01' },
  };
  assert.equal(
    memberStatistics(oldBelt, visits, trainings, '2026-06-30', 'gi').start,
    '2025-11-01',
  );
  assert.equal(
    memberStatistics(oldBelt, visits, trainings, '2026-06-30', 'gi').yearTotal,
    2,
  );
  assert.equal(
    memberStatistics(member, visits, trainings, '2026-06-30', 'gi').basis,
    'belt-missing',
  );
});
test('rank edits preserve attendance and append previous ranks, while name edits retain stable identity', () => {
  const old = { color: 'white' as const, since: '2025-01-01' },
    next = { color: 'blue' as const, since: '2026-05-01' };
  assert.deepEqual(beltHistoryAfter(old, next, []), [old]);
  assert.deepEqual(beltHistoryAfter(next, next, [old]), [old]);
  assert.deepEqual(beltHistoryAfter(next, null, [old]), [old, next]);
  let d = emptyData();
  d = upsertLocal(d, 'members', { ...member, bjjBelt: old, beltHistory: [] });
  const visits = [record('session', '2026-01-01')];
  d = { ...d, attendance: visits };
  const renamed = {
    ...d.members[0],
    name: 'Anna Newname',
    bjjBelt: next,
    beltHistory: [old],
  };
  d = upsertLocal(d, 'members', renamed);
  assert.equal(d.members[0].id, member.id);
  assert.deepEqual(d.attendance, visits);
  assert.throws(() =>
    validate('members', {
      ...member,
      bjjBelt: { color: 'blue', since: '2026-02-30' },
    }),
  );
});
test('frequent shortlist counts only last 90 days, unique participants per unit, no future; ties use alphabet', () => {
  const people = [
    member,
    { ...member, id: 'zoe', name: 'Zoe' },
    { ...member, id: 'bert', name: 'Bert' },
    { ...member, id: 'new', name: 'New' },
  ];
  const visits = [
    record('a', '2026-06-30', 'gi', ['member', 'member']),
    record('b', '2026-06-20', 'gi', ['member']),
    record('c', '2026-06-10', 'mma', ['zoe']),
    record('d', '2026-06-11', 'gi', ['bert']),
    record('e', '2026-01-01', 'gi', ['new']),
    record('f', '2026-07-01', 'gi', ['new']),
  ];
  assert.deepEqual(
    frequentMembers(people, visits, trainings, '2026-06-30').map((p) => [
      p.member.id,
      p.count,
    ]),
    [
      ['member', 2],
      ['bert', 1],
      ['zoe', 1],
    ],
  );
  assert.deepEqual(
    frequentMembers(people, visits, trainings, '2026-06-30', 'gi').map(
      (p) => p.member.id,
    ),
    ['member', 'bert'],
  );
  assert.equal(
    frequentMembers(people, visits, trainings, '2026-06-30', 'all', 1).length,
    1,
  );
  assert.deepEqual(
    memberSearch(
      [
        { ...member, name: 'Änne' },
        { ...member, id: 'b', name: 'Bert' },
      ],
      'anne',
    ).map((m) => m.name),
    ['Änne'],
  );
});
test('new category snapshots are immutable on correction and known legacy titles remain categorized', () => {
  const t = trainings.find((t) => t.discipline === 'gi')!;
  const saved = attendanceDraft(t, '2026-10-27', ['member']);
  assert.equal(saved.discipline, 'gi');
  const renamed = { ...t, name: 'Now MMA', discipline: 'mma' as const };
  assert.equal(
    attendanceDraft(renamed, saved.date, [], saved).discipline,
    'gi',
  );
  const old = { ...saved };
  delete old.discipline;
  assert.equal(
    attendanceDraft(renamed, old.date, [], old).discipline,
    undefined,
  );
  assert.equal(attendanceDiscipline(old, [renamed]), 'gi');
});
test('leap days and DST boundaries are based on dates, not device-clock hours', () => {
  const s = memberStatistics(
    member,
    [
      record('a', '2024-02-28', 'mma'),
      record('b', '2024-02-29', 'mma'),
      record('c', '2024-03-01', 'mma'),
    ],
    trainings,
    '2024-03-01',
  );
  assert.equal(s.days, 3);
  assert.equal(s.yearTotal, 3);
  const dst = memberStatistics(
    member,
    [record('d', '2026-03-28', 'mma')],
    trainings,
    '2026-03-30',
  );
  assert.equal(dst.days, 3);
});
test('rankings combine sports or specific units once, share a period, and assign equal ranks to ties', () => {
  const people = [
    member,
    { ...member, id: 'bert', name: 'Bert' },
    { ...member, id: 'zoe', name: 'Zoe' },
  ];
  const visits = [
    record('gi-1', '2026-06-01', 'gi', ['member', 'bert']),
    record('nogi-1', '2026-06-02', 'nogi', ['member', 'member']),
    record('mma-1', '2026-06-03', 'mma', ['zoe']),
    record('prior', '2025-12-31', 'nogi', ['bert']),
    record('future', '2026-07-01', 'gi', ['bert']),
  ].map((a) => ({ ...a, trainingId: a.id }));
  const range = { from: '2026-01-01', to: '2026-06-30', today: '2026-06-30' };
  assert.deepEqual(
    trainingRanking(people, visits, trainings, range).map((r) => [
      r.member.id,
      r.count,
      r.rank,
    ]),
    [
      ['member', 2, 1],
      ['bert', 1, 2],
      ['zoe', 1, 2],
    ],
  );
  assert.deepEqual(
    trainingRanking(people, visits, trainings, {
      ...range,
      sports: ['gi', 'nogi'],
    }).map((r) => [r.member.id, r.count]),
    [
      ['member', 2],
      ['bert', 1],
    ],
  );
  assert.deepEqual(
    trainingRanking(people, visits, trainings, {
      ...range,
      sports: ['nogi'],
    }).map((r) => [r.member.id, r.count]),
    [['member', 1]],
  );
  assert.deepEqual(
    trainingRanking(people, visits, trainings, {
      ...range,
      trainingIds: ['gi-1', 'nogi-1'],
    }).map((r) => [r.member.id, r.count]),
    [
      ['member', 2],
      ['bert', 1],
    ],
  );
  assert.deepEqual(
    trainingRanking(people, visits, trainings, {
      ...range,
      trainingIds: ['mma-1'],
      sports: ['gi'],
    }).map((r) => r.member.id),
    ['zoe'],
  );
  assert.equal(
    trainingRanking(people, visits, trainings, { ...range, from: '2026-06-03' })
      .length,
    1,
  );
  assert.throws(() =>
    trainingRanking(people, visits, trainings, {
      ...range,
      from: '2026-07-01',
    }),
  );
  const promoted = people.map((m) => ({
    ...m,
    bjjBelt: { color: 'purple' as const, since: '2026-06-30' },
  }));
  assert.deepEqual(
    trainingRanking(promoted, visits, trainings, range).map((r) => r.count),
    [2, 1, 1],
  );
});
