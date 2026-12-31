import { useState } from 'react';
import { Search, Trophy } from 'lucide-react';
import type { Data, Member } from '../model';
import { days } from '../model';
import { disciplines, type Discipline } from '../disciplines';
import { memberSearch, trainingRanking } from '../statistics';
import { BeltBadge } from './BeltBadge';
export function TrainingRanking({
  data,
  today,
  onOpen,
}: {
  data: Data;
  today: string;
  onOpen: (m: Member) => void;
}) {
  const [period, setPeriod] = useState('year'),
    [sports, setSports] = useState<Discipline[]>([]),
    [trainingIds, setTrainingIds] = useState<string[]>([]),
    [search, setSearch] = useState(''),
    [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`),
    [to, setTo] = useState(today);
  const cutoff = new Date(`${today}T00:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - 89);
  const range = {
    from:
      period === 'year'
        ? `${today.slice(0, 4)}-01-01`
        : period === 'month'
          ? `${today.slice(0, 7)}-01`
          : period === '90'
            ? cutoff.toISOString().slice(0, 10)
            : from,
    to: period === 'custom' ? to : today,
    today,
    sports,
    trainingIds,
  };
  let error = '';
  let rows: ReturnType<typeof trainingRanking> = [];
  try {
    rows = trainingRanking(
      data.members,
      data.attendance,
      data.trainings,
      range,
    );
  } catch (e) {
    error = e instanceof Error ? e.message : 'Ungültiger Zeitraum.';
  }
  const visible = new Set(memberSearch(data.members, search).map((m) => m.id));
  const units = [
    ...data.trainings.map((t) => ({
      id: t.id,
      label: `${days[t.day]} ${t.start} · ${t.name}`,
    })),
    ...data.attendance
      .filter((a) => !data.trainings.some((t) => t.id === a.trainingId))
      .filter(
        (a, index, all) =>
          all.findIndex((v) => v.trainingId === a.trainingId) === index,
      )
      .map((a) => ({
        id: a.trainingId,
        label: `${a.start} · ${a.trainingName} (archiviert)`,
      })),
  ];
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>
            <Trophy size={18} /> Wer trainiert am meisten?
          </h2>
          <p>Gemeinsamer Zeitraum für alle · jede Teilnahme zählt einmal.</p>
        </div>
      </div>
      <div
        className="ranking-period"
        role="group"
        aria-label="Zeitraum der Rangliste"
      >
        {[
          { id: 'year', label: 'Dieses Jahr' },
          { id: 'month', label: 'Dieser Monat' },
          { id: '90', label: '90 Tage' },
          { id: 'custom', label: 'Eigener Zeitraum' },
        ].map((p) => (
          <button
            key={p.id}
            className={period === p.id ? 'selected' : ''}
            aria-pressed={period === p.id}
            onClick={() => setPeriod(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {period === 'custom' && (
        <div className="ranking-dates">
          <label>
            Von
            <input
              aria-label="Rangliste von"
              type="date"
              value={from}
              max={today}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Bis
            <input
              aria-label="Rangliste bis"
              type="date"
              value={to}
              max={today}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
      )}
      <div
        className="category-filter"
        role="group"
        aria-label="Sportarten der Rangliste"
      >
        <button
          className={
            !sports.length && !trainingIds.length
              ? 'category-chip selected'
              : 'category-chip'
          }
          aria-pressed={!sports.length && !trainingIds.length}
          onClick={() => {
            setSports([]);
            setTrainingIds([]);
          }}
        >
          Overall
        </button>
        {disciplines.map((d) => (
          <button
            key={d.id}
            className={
              sports.includes(d.id) && !trainingIds.length
                ? 'category-chip selected'
                : 'category-chip'
            }
            aria-pressed={sports.includes(d.id) && !trainingIds.length}
            onClick={() => {
              setTrainingIds([]);
              setSports((values) =>
                values.includes(d.id)
                  ? values.filter((v) => v !== d.id)
                  : [...values, d.id],
              );
            }}
          >
            {d.label}
          </button>
        ))}
      </div>
      <details className="ranking-units">
        <summary>
          Einzelne Trainings kombinieren{' '}
          {trainingIds.length ? `(${trainingIds.length} gewählt)` : ''}
        </summary>
        <p className="form-note">
          Gewählte Einheiten ersetzen den Sportartenfilter. Mehrere Einheiten
          werden gemeinsam gezählt.
        </p>
        {units.map((unit) => (
          <label className="ranking-unit" key={unit.id}>
            <input
              type="checkbox"
              checked={trainingIds.includes(unit.id)}
              onChange={() =>
                setTrainingIds((values) =>
                  values.includes(unit.id)
                    ? values.filter((v) => v !== unit.id)
                    : [...values, unit.id],
                )
              }
            />
            <span>{unit.label}</span>
          </label>
        ))}
        {trainingIds.length > 0 && (
          <button className="text-button" onClick={() => setTrainingIds([])}>
            Einheitenfilter aufheben
          </button>
        )}
      </details>
      <p className="ranking-caption">
        {trainingIds.length
          ? `${trainingIds.length} ausgewählte Einheiten`
          : sports.length
            ? sports
                .map((s) => disciplines.find((d) => d.id === s)?.label)
                .join(' + ')
            : 'Overall · alle Sportarten'}{' '}
        · {range.from} bis {range.to}
      </p>
      <div className="filters">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Rangliste nach Teilnehmer suchen"
            placeholder="Name suchen …"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      {error ? (
        <div className="notice error" role="alert">
          {error}
        </div>
      ) : rows.filter((r) => visible.has(r.member.id)).length ? (
        rows
          .filter((r) => visible.has(r.member.id))
          .map((row) => (
            <button
              className="ranking-row"
              key={row.member.id}
              onClick={() => onOpen(row.member)}
              aria-label={`Platz ${row.rank}: ${row.member.name}, ${row.count} Trainings`}
            >
              <span className="ranking-place">{row.rank}</span>
              <span className="ranking-name">
                <strong>
                  {row.member.name} <BeltBadge belt={row.member.bjjBelt} />
                </strong>
                <small>Profil & Statistik öffnen</small>
              </span>
              <span className="ranking-count">
                <strong>{row.count}</strong>
                <small>Trainings</small>
              </span>
            </button>
          ))
      ) : (
        <div className="empty">
          Für diese Auswahl sind keine Trainingsteilnahmen erfasst.
        </div>
      )}
      <p className="stat-caption ranking-note">
        Gleiche Anzahl = gleicher Platz. Die persönliche Gürtelperiode verändert
        diese gemeinsame Rangliste nicht. Bei mehreren Filtern wird dieselbe
        Einheit nicht mehrfach gezählt.
      </p>
    </section>
  );
}
