import { beltOptions, type BjjBelt } from '../belts';
export function BeltBadge({ belt }: { belt: BjjBelt | null | undefined }) {
  const option = beltOptions.find((b) => b.color === belt?.color);
  return option ? (
    <span className="belt-badge" aria-label={`BJJ-Gürtel ${option.label}`}>
      <span aria-hidden="true">{option.emoji}</span> {option.label}
    </span>
  ) : null;
}
