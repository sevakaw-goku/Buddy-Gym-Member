import { useState } from 'react';
import { Search } from 'lucide-react';
import type { Data, Member } from '../model';
import { memberSearch, memberStatistics } from '../statistics';
import { disciplines, type Discipline } from '../disciplines';
import { beltOptions } from '../belts';
import { BeltBadge } from './BeltBadge';
import { CategoryFilter } from './CategoryFilter';
const number = (n: number) =>
  n.toLocaleString('de-CH', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
const date = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('de-CH');
export function MemberStatistics({
  member,
  data,
  today,
  onEdit,
}: {
  member: Member;
  data: Data;
  today: string;
  onEdit: () => void;
}) {
  const stats = memberStatistics(
    member,
    data.attendance,
    data.trainings,
    today,
  );
  const bjj = memberStatistics(
    member,
    data.attendance,
    data.trainings,
    today,
    'bjj',
  );
  return (
    <div className="member-statistics">
      <div className="member-profile-heading">
        <h3>
          {member.name} <BeltBadge belt={member.bjjBelt} />
        </h3>
        <button className="text-button" onClick={onEdit}>
          Name / Gürtel bearbeiten
        </button>
      </div>
      <div className="personal-metrics">
        <Metric
          label="Trainings seit Jahresbeginn"
          value={String(stats.yearTotal)}
        />
        <Metric label="Ø pro Woche" value={number(stats.weekly)} />
        <Metric label="Ø pro Monat" value={number(stats.monthly)} />
      </div>
      <p className="stat-caption">
        Alle Sportarten · Durchschnitt seit {date(stats.start)}. Bei neuen
        Personen zählt die erste erfasste Teilnahme.
      </p>
      {member.bjjBelt && (
        <div className="belt-summary">
          <strong>BJJ seit Gürtelvergabe · {date(member.bjjBelt.since)}</strong>
          <div className="personal-metrics">
            <Metric label="Gi + No-Gi Trainings" value={String(bjj.total)} />
            <Metric label="Ø pro Woche" value={number(bjj.weekly)} />
            <Metric label="Ø pro Monat" value={number(bjj.monthly)} />
          </div>
        </div>
      )}
      <h3 className="section-title">Nach Sportart</h3>
      <div className="discipline-statistics">
        {disciplines.map((d) => {
          const value = memberStatistics(
            member,
            data.attendance,
            data.trainings,
            today,
            d.id,
          );
          return (
            <article key={d.id} className="discipline-stat">
              <h4>{d.label}</h4>
              <p>
                {value.basis === 'belt'
                  ? 'Seit letzter Gürtelvergabe'
                  : value.basis === 'belt-missing'
                    ? 'Gürteldatum fehlt · ab Jahresbeginn'
                    : 'Ab Jahresbeginn'}{' '}
                · erfasst ab {date(value.start)}
              </p>
              <dl>
                <div>
                  <dt>Ø / Woche</dt>
                  <dd>{number(value.weekly)}</dd>
                </div>
                <div>
                  <dt>Ø / Monat</dt>
                  <dd>{number(value.monthly)}</dd>
                </div>
                <div>
                  <dt>Seit 1. Januar</dt>
                  <dd>{value.yearTotal}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>
      {Boolean(member.beltHistory?.length) && (
        <details className="belt-history">
          <summary>
            Frühere Gürteleinträge ({member.beltHistory!.length})
          </summary>
          {member
            .beltHistory!.slice()
            .reverse()
            .map((belt, index) => (
              <p key={index}>
                {beltOptions.find((b) => b.color === belt.color)?.emoji}{' '}
                {beltOptions.find((b) => b.color === belt.color)?.label} · seit{' '}
                {date(belt.since)}
              </p>
            ))}
        </details>
      )}
      <p className="stat-caption">
        Gezählt werden gespeicherte Trainingsteilnahmen bis heute. Ein
        Gürtelwechsel bewahrt frühere Anwesenheiten. Für einen kurzen Zeitraum
        wird mindestens eine Woche beziehungsweise ein Monat angesetzt.
      </p>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="personal-metric">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
export function MemberStatisticsList({
  data,
  today,
  onOpen,
}: {
  data: Data;
  today: string;
  onOpen: (m: Member) => void;
}) {
  const [search, setSearch] = useState(''),
    [scope, setScope] = useState<Discipline | 'all'>('all');
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Teilnehmerstatistiken</h2>
          <p>Jahresgesamt und persönlicher Trainingsdurchschnitt.</p>
        </div>
      </div>
      <CategoryFilter value={scope} onChange={setScope} />
      <div className="filters">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Statistik nach Teilnehmer suchen"
            placeholder="Name suchen …"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      {memberSearch(data.members, search).map((member) => {
        const value = memberStatistics(
          member,
          data.attendance,
          data.trainings,
          today,
          scope,
        );
        return (
          <button
            key={member.id}
            className="statistics-person"
            onClick={() => onOpen(member)}
          >
            <strong>
              {member.name} <BeltBadge belt={member.bjjBelt} />
            </strong>
            <span>
              {value.yearTotal} seit Jahresbeginn · Ø {number(value.weekly)} /
              Woche · Ø {number(value.monthly)} / Monat
            </span>
            <small>
              {value.basis === 'belt'
                ? 'Ab letzter Gürtelvergabe'
                : value.basis === 'belt-missing'
                  ? 'Gürteldatum fehlt · ab Jahresbeginn'
                  : 'Ab Jahresbeginn'}{' '}
              · seit {date(value.start)}
            </small>
          </button>
        );
      })}
      {!memberSearch(data.members, search).length && (
        <div className="empty">Noch keine passenden Teilnehmer.</div>
      )}
    </section>
  );
}
