import {
  type Attendance,
  type Member,
  type Training,
  validDate,
} from './model.ts';
import { attendanceDiscipline, type Discipline } from './disciplines.ts';
export type StatisticsScope = Discipline | 'all' | 'bjj';
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86400000;
const matches = (
  record: Attendance,
  trainings: Training[],
  scope: StatisticsScope,
) =>
  scope === 'all' ||
  (scope === 'bjj'
    ? ['gi', 'nogi'].includes(attendanceDiscipline(record, trainings) ?? '')
    : attendanceDiscipline(record, trainings) === scope);
export function memberStatistics(
  member: Member,
  attendance: Attendance[],
  trainings: Training[],
  today: string,
  scope: StatisticsScope = 'all',
) {
  if (!validDate(today)) throw new Error('Ungültiger Auswertungsstichtag.');
  const records = attendance.filter(
    (a) =>
      validDate(a.date) && a.date <= today && a.memberIds.includes(member.id),
  );
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const first = records.reduce(
    (min, a) => (a.date < min ? a.date : min),
    today,
  );
  const beltScope = scope === 'gi' || scope === 'nogi' || scope === 'bjj';
  const beltSince = member.bjjBelt?.since;
  const useBelt = Boolean(
    beltScope && beltSince && validDate(beltSince) && beltSince <= today,
  );
  const requestedStart = useBelt ? beltSince! : yearStart;
  const start = requestedStart > first ? requestedStart : first;
  const filtered = records.filter((a) => matches(a, trainings, scope));
  const total = filtered.filter((a) => a.date >= start).length;
  const yearTotal = filtered.filter((a) => a.date >= yearStart).length;
  // Inclusive UTC date arithmetic avoids daylight-saving shifts. A short observation
  // is at least one week/month, so a first visit does not become a 30-visits projection.
  const days = Math.max(1, dayNumber(today) - dayNumber(start) + 1);
  return {
    start,
    total,
    yearTotal,
    weekly: total / Math.max(1, days / 7),
    monthly: total / Math.max(1, days / (365.2425 / 12)),
    days,
    basis: useBelt ? 'belt' : beltScope ? 'belt-missing' : 'year',
  } as const;
}
export const nameCompare = (a: Member, b: Member) =>
  a.name.localeCompare(b.name, 'de-CH', {
    sensitivity: 'base',
    numeric: true,
  }) || a.id.localeCompare(b.id);
export function memberSearch(members: Member[], search: string) {
  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('de-CH');
  const query = normalize(search.trim());
  return members
    .filter((m) => normalize(`${m.name} ${m.email}`).includes(query))
    .sort(nameCompare);
}
export function frequentMembers(
  members: Member[],
  attendance: Attendance[],
  trainings: Training[],
  today: string,
  scope: StatisticsScope = 'all',
  limit = 10,
) {
  const counts = new Map<string, number>();
  const end = dayNumber(today),
    start = end - 89;
  for (const a of attendance) {
    const date = validDate(a.date) ? dayNumber(a.date) : NaN;
    if (
      date < start ||
      date > end ||
      !Number.isFinite(date) ||
      !matches(a, trainings, scope)
    )
      continue;
    for (const id of new Set(a.memberIds))
      counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return members
    .filter((m) => (counts.get(m.id) ?? 0) > 0)
    .sort(
      (a, b) =>
        (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || nameCompare(a, b),
    )
    .slice(0, limit)
    .map((member) => ({ member, count: counts.get(member.id)! }));
}
export function trainingRanking(
  members: Member[],
  attendance: Attendance[],
  trainings: Training[],
  {
    from,
    to,
    today,
    sports = [],
    trainingIds = [],
  }: {
    from: string;
    to: string;
    today: string;
    sports?: Discipline[];
    trainingIds?: string[];
  },
) {
  if (!validDate(from) || !validDate(to) || from > to)
    throw new Error('Bitte einen gültigen Zeitraum wählen.');
  const counts = new Map<string, number>();
  for (const record of attendance) {
    if (
      !validDate(record.date) ||
      record.date < from ||
      record.date > to ||
      record.date > today
    )
      continue;
    if (
      trainingIds.length
        ? !trainingIds.includes(record.trainingId)
        : sports.length &&
          !sports.includes(attendanceDiscipline(record, trainings)!)
    )
      continue;
    for (const id of new Set(record.memberIds))
      counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const rows = members
    .filter((m) => (counts.get(m.id) ?? 0) > 0)
    .sort(
      (a, b) =>
        (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || nameCompare(a, b),
    );
  let rank = 0,
    lastCount = -1;
  return rows.map((member, index) => {
    const count = counts.get(member.id)!;
    if (count !== lastCount) rank = index + 1;
    lastCount = count;
    return { member, count, rank };
  });
}
