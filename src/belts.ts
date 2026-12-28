export const beltOptions = [
  { color: 'white', label: 'Weiss', emoji: '⚪' },
  { color: 'grey', label: 'Grau', emoji: '🩶' },
  { color: 'yellow', label: 'Gelb', emoji: '🟡' },
  { color: 'orange', label: 'Orange', emoji: '🟠' },
  { color: 'green', label: 'Grün', emoji: '🟢' },
  { color: 'blue', label: 'Blau', emoji: '🔵' },
  { color: 'purple', label: 'Violett', emoji: '🟣' },
  { color: 'brown', label: 'Braun', emoji: '🟤' },
  { color: 'black', label: 'Schwarz', emoji: '⚫' },
] as const;
export type BeltColor = (typeof beltOptions)[number]['color'];
export type BjjBelt = { color: BeltColor; since: string };
export const isBeltColor = (value: unknown): value is BeltColor =>
  beltOptions.some((b) => b.color === value);
export function beltHistoryAfter(
  previous: BjjBelt | null | undefined,
  next: BjjBelt | null,
  history: BjjBelt[] = [],
): BjjBelt[] {
  return previous &&
    (previous.color !== next?.color || previous.since !== next?.since)
    ? [...history, { ...previous }]
    : [...history];
}
