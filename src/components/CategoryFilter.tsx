import { disciplines, type Discipline } from '../disciplines';
export function CategoryFilter({
  value,
  onChange,
}: {
  value: Discipline | 'all';
  onChange: (value: Discipline | 'all') => void;
}) {
  return (
    <div className="category-filter" role="group" aria-label="Sportart filtern">
      {[{ id: 'all', label: 'Alle' }, ...disciplines].map((d) => (
        <button
          key={d.id}
          className={
            value === d.id ? 'category-chip selected' : 'category-chip'
          }
          aria-pressed={value === d.id}
          onClick={() => onChange(d.id as Discipline | 'all')}
        >
          {d.label}
        </button>
      ))}
    </div>
  );
}
