import { useState } from 'react';
import { Check, ChevronRight, Plus, Search, TrendingUp } from 'lucide-react';
import type { Data, Member } from '../model';
import {
  frequentMembers,
  memberSearch,
  type StatisticsScope,
} from '../statistics';
import { BeltBadge } from './BeltBadge';
export function MemberDirectory({
  data,
  search,
  onSearch,
  onOpen,
  onEdit,
  attendance = false,
  selected = [],
  onToggle,
  busy = false,
  today,
  scope = 'all',
}: {
  data: Data;
  search: string;
  onSearch: (value: string) => void;
  onOpen: (member: Member) => void;
  onEdit: (member: Member) => void;
  attendance?: boolean;
  selected?: string[];
  onToggle?: (id: string) => void;
  busy?: boolean;
  today: string;
  scope?: StatisticsScope;
}) {
  const [alphabetical, setAlphabetical] = useState(false);
  const filtered = memberSearch(data.members, search);
  const popular =
    attendance && !alphabetical && !search.trim()
      ? frequentMembers(filtered, data.attendance, data.trainings, today, scope)
      : [];
  const remaining = filtered.filter(
    (m) => !popular.some((p) => p.member.id === m.id),
  );
  const groups = new Map<string, Member[]>();
  for (const member of remaining) {
    const letter =
      member.name
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .slice(0, 1)
        .toLocaleUpperCase('de-CH') || '#';
    groups.set(letter, [...(groups.get(letter) ?? []), member]);
  }
  function row(member: Member, count?: number) {
    const present = selected.includes(member.id);
    return (
      <div
        className={`member-row ${present && attendance ? 'is-present' : ''}`}
        key={member.id}
        data-member-id={member.id}
      >
        <span className="avatar">
          {member.name
            .split(' ')
            .map((s) => s[0])
            .slice(0, 2)
            .join('')}
        </span>
        <div className="member-name">
          <button
            className="member-open"
            onClick={() => onOpen(member)}
            aria-label={`Statistik von ${member.name} öffnen`}
          >
            <strong>
              {member.name} <BeltBadge belt={member.bjjBelt} />
            </strong>
            <span>
              {count !== undefined
                ? `${count} Trainings in 90 Tagen`
                : member.email || 'Profil & Statistik'}
            </span>
          </button>
        </div>
        <button
          className="text-button member-edit"
          aria-label={`${member.name} bearbeiten`}
          onClick={() => onEdit(member)}
        >
          Bearbeiten <ChevronRight size={14} />
        </button>
        {attendance && (
          <label
            className="attendance-check"
            title={present ? 'Anwesend' : 'Als anwesend markieren'}
          >
            <input
              type="checkbox"
              aria-label={`${member.name}: anwesend`}
              checked={present}
              disabled={busy}
              onChange={() => onToggle?.(member.id)}
            />
            <span className="check-icon" aria-hidden="true">
              {present ? <Check size={20} /> : <Plus size={20} />}
            </span>
            <span className="check-label">Anwesend</span>
          </label>
        )}
      </div>
    );
  }
  return (
    <div className="directory">
      <div className="filters">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Teilnehmer suchen"
            placeholder="Name suchen …"
            autoComplete="off"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
          />
        </label>
      </div>
      {attendance && (
        <div
          className="directory-sort"
          role="group"
          aria-label="Teilnehmer sortieren"
        >
          <button
            className={!alphabetical ? 'selected' : ''}
            aria-pressed={!alphabetical}
            onClick={() => setAlphabetical(false)}
          >
            <TrendingUp size={15} /> Häufig zuerst
          </button>
          <button
            className={alphabetical ? 'selected' : ''}
            aria-pressed={alphabetical}
            onClick={() => setAlphabetical(true)}
          >
            Alle A–Z
          </button>
        </div>
      )}
      {popular.length > 0 && (
        <section
          className="roster-section frequent"
          aria-label="Häufige Teilnehmer"
        >
          <h3>
            Häufig im Training{' '}
            <small>
              Letzte 90 Tage ·{' '}
              {scope === 'all' ? 'alle Sportarten' : 'diese Sportart'}
            </small>
          </h3>
          {popular.map((p) => row(p.member, p.count))}
        </section>
      )}
      {remaining.length > 0 && (
        <div
          className="alphabetical-directory"
          aria-label="Alphabetische Teilnehmerliste"
        >
          {[...groups].map(([letter, members]) => (
            <section
              className="roster-section"
              key={letter}
              aria-label={`Teilnehmer ${letter}`}
            >
              <h3 className="alphabet-letter">{letter}</h3>
              {members.map((m) => row(m))}
            </section>
          ))}
        </div>
      )}
      {!filtered.length && (
        <div className="empty">
          {data.members.length
            ? 'Keine Teilnehmer gefunden.'
            : 'Noch keine Teilnehmer. Erfasse die erste Person über «Teilnehmer hinzufügen».'}
        </div>
      )}
    </div>
  );
}
