export const disciplines = [
  { id: 'mma', label: 'MMA' },
  { id: 'striking', label: 'Kickboxen/Boxen' },
  { id: 'nogi', label: 'No-Gi' },
  { id: 'gi', label: 'Gi' },
  { id: 'kids', label: 'Kids' },
] as const;
export type Discipline = (typeof disciplines)[number]['id'];
export const isDiscipline = (value: unknown): value is Discipline =>
  disciplines.some((d) => d.id === value);
export function inferDiscipline(name: string): Discipline | null {
  const value = name.toLocaleLowerCase('de-CH');
  if (/kids|kleinkind|\bu14\b/.test(value)) return 'kids';
  if (/no[\s-]?gi|grappling/.test(value)) return 'nogi';
  if (/\bgi\b/.test(value)) return 'gi';
  if (/mma|wrestling/.test(value)) return 'mma';
  if (/kickbox|boxing|boxen/.test(value)) return 'striking';
  return null;
}
export function trainingDiscipline(training: {
  name: string;
  discipline?: Discipline;
}) {
  return training.discipline ?? inferDiscipline(training.name);
}
export function attendanceDiscipline(
  record: { trainingName: string; discipline?: Discipline; trainingId: string },
  trainings: { id: string; name: string; discipline?: Discipline }[],
) {
  return (
    record.discipline ??
    inferDiscipline(record.trainingName) ??
    trainings.find((t) => t.id === record.trainingId)?.discipline ??
    null
  );
}
export const disciplineLabel = (discipline: Discipline | null) =>
  disciplines.find((d) => d.id === discipline)?.label ?? 'Nicht zugeordnet';
