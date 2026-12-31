import { useMemo, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { refresh, sheetsConnected, useSiteData } from '../data/store';
import type { Member } from '../data/store';
import { useReveal } from '../motion';
import { cn } from '../utils';
import { CountUp } from './CountUp';
import { SearchIcon } from './Icons';
import { Parallax } from './Parallax';
import { initials, Photo } from './Photo';
import { ProfileModal } from './ProfileModal';
import { KNOWN_ROLES, roleName, roleStyle } from './roles';
import { SectionHeading } from './SectionHeading';

/** Hexagon avatar, echoing the shield in the logo. */
function Avatar({ member, large }: { member: Member; large: boolean }) {
  const style = roleStyle(roleName(member.role));
  return (
    <span aria-hidden="true" className={cn('tile-avatar hex relative shrink-0', large ? 'h-14 w-12' : 'h-11 w-10', style.frame)}>
      <span className="hex absolute inset-[2px] flex items-center justify-center overflow-hidden bg-panel">
        <Photo src={member.photo} fallback={<span className={cn('font-display', large ? 'text-lg' : 'text-[15px]', style.text)}>{initials(member.name)}</span>} />
      </span>
    </span>
  );
}

/** Tiles of a group cascade in one after another; capped so a long list doesn't take forever. */
const cascade = (index: number) => ({ animationDelay: `${Math.min(index, 14) * 45}ms` });

function MemberTile({ member, index, onOpen }: { member: Member; index: number; onOpen: (member: Member) => void }) {
  const role = roleName(member.role);
  const style = roleStyle(role);
  return (
    <li
      className={cn(
        'tile relative flex min-w-0 cursor-pointer items-center gap-3 border border-line bg-panel',
        style.featured ? 'notch px-4 py-4 sm:px-5' : 'rounded-md px-3 py-2.5',
      )}
      style={cascade(index)}
    >
      {style.featured && <span aria-hidden="true" className={cn('absolute inset-y-3 left-0 w-0.5', style.bar)} />}
      {style.featured && <span aria-hidden="true" className="tile-shine" style={{ animationDelay: `${index * 1.3}s` }} />}
      <Avatar member={member} large={style.featured} />
      <div className="min-w-0 flex-1">
        <p className={cn('truncate font-semibold text-white', style.featured ? 'text-base' : 'text-sm')} title={member.name}>
          {member.name}
        </p>
        <p className="mt-1 flex min-w-0 items-center gap-2 text-xs text-mute">
          <span className={cn('truncate rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider', style.chip)}>{role}</span>
          {member.games.length > 0 && <span className="shrink-0">{member.games.length} game</span>}
        </p>
      </div>
      {/* Covers the whole tile, so photo, name and card all open the profile */}
      <button type="button" onClick={() => onOpen(member)} aria-haspopup="dialog" aria-label={`Lihat profil ${member.name}`} className="absolute inset-0 rounded-[inherit] focus-visible:-outline-offset-4" />
    </li>
  );
}

/** Hands the cursor position to the tile under it, which lights up around it (.tile in index.css). */
function trackPointer(e: ReactPointerEvent<HTMLUListElement>) {
  const tile = (e.target as Element).closest<HTMLElement>('li');
  if (!tile) return;
  const box = tile.getBoundingClientRect();
  tile.style.setProperty('--mx', `${e.clientX - box.left}px`);
  tile.style.setProperty('--my', `${e.clientY - box.top}px`);
}

function Group({ role, list, onOpen }: { role: string; list: Member[]; onOpen: (member: Member) => void }) {
  const ref = useReveal<HTMLDivElement>();
  const style = roleStyle(role);
  return (
    <div ref={ref} data-reveal="group">
      <h3 className="mb-5 flex items-center gap-3 font-display text-xl uppercase tracking-[0.15em]">
        <span aria-hidden="true" className={cn('hex h-3.5 w-3', style.bar)} />
        <span className={style.text}>{role}</span>
        <span className="font-sans text-xs text-mute">{list.length}</span>
        <span aria-hidden="true" className="group-rule h-px flex-1 bg-gradient-to-r from-line to-transparent" />
      </h3>
      <ul onPointerMove={trackPointer} className={cn('grid gap-2.5 sm:gap-3', style.grid)}>
        {list.map((m, i) => (
          <MemberTile key={m.id} member={m} index={i} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  );
}

/** Spreadsheet order ("Urutan tampilan"); rows without a number keep their sheet order, last. */
const byOrder = (a: Member, b: Member) => (a.order ?? Infinity) - (b.order ?? Infinity) || 0;

/**
 * Role groups follow the lowest "Urutan tampilan" among their members, so the sheet decides where a
 * new role (e.g. "Founder") goes. Without numbers: built-in order, other roles just above "Member".
 */
function sortRoles(members: Member[]): string[] {
  const rank = (role: string) => {
    const at = KNOWN_ROLES.indexOf(role);
    return at < 0 ? KNOWN_ROLES.indexOf('Member') - 0.5 : at;
  };
  const first = (role: string) => Math.min(...members.filter((m) => roleName(m.role) === role).map((m) => m.order ?? Infinity));
  return [...new Set(members.map((m) => roleName(m.role)))].sort((a, b) => first(a) - first(b) || rank(a) - rank(b));
}

/** Placeholder tiles while the first load is running. */
function Skeleton() {
  return (
    <div role="status" className="mt-12">
      <span className="sr-only">Memuat daftar member…</span>
      <ul aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="flex animate-pulse items-center gap-3 rounded-md border border-line bg-panel px-3 py-3" style={{ animationDelay: `${i * 90}ms` }}>
            <span className="hex h-11 w-10 shrink-0 bg-line" />
            <span className="flex-1 space-y-2">
              <span className="block h-3 w-3/4 rounded bg-line" />
              <span className="block h-2.5 w-1/3 rounded bg-line/70" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Members() {
  const { data, loading, failed } = useSiteData();
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const barRef = useReveal<HTMLDivElement>();

  const members = useMemo(() => [...(data?.members ?? [])].sort(byOrder), [data]);
  const roles = useMemo(() => sortRoles(members), [members]);
  // The chosen role may vanish after a refresh
  const active = filter === 'All' || roles.includes(filter) ? filter : 'All';
  const opened = members.find((m) => m.id === openId);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (m: Member) => !q || m.name.toLowerCase().includes(q) || m.games.some((g) => g.ign.toLowerCase().includes(q));
    return roles
      .filter((r) => active === 'All' || active === r)
      .map((role) => ({ role, list: members.filter((m) => roleName(m.role) === role && match(m)) }))
      .filter((g) => g.list.length > 0);
  }, [members, roles, active, query]);

  const shown = groups.reduce((n, g) => n + g.list.length, 0);
  const counts = (role: string) => members.filter((m) => roleName(m.role) === role).length;
  const filters = [{ value: 'All', n: members.length }, ...roles.map((r) => ({ value: r, n: counts(r) }))];
  const reset = () => {
    setQuery('');
    setFilter('All');
  };

  return (
    <section id="members" aria-labelledby="members-title" className="relative overflow-hidden py-20 md:py-28">
      <div aria-hidden="true" className="ornament-stars absolute inset-0 opacity-40" />
      <div className="wrap relative">
        {members.length > 0 && (
          <Parallax amp={-90} className="pointer-events-none absolute -top-4 right-4 hidden sm:right-6 lg:right-8 lg:block">
            <span aria-hidden="true" className="text-outline block select-none font-display text-[12rem] leading-none">
              <CountUp to={members.length} />
            </span>
          </Parallax>
        )}

        <SectionHeading id="members-title" label="Members" title="Daftar Member">
          {members.length > 0 ? `${members.length} orang · ${roles.map((r) => `${counts(r)} ${r}`).join(' · ')}` : 'Anggota JAYA E-SPORT'}
        </SectionHeading>

        {sheetsConnected && data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
            {failed && <span role="status">Spreadsheet lagi nggak bisa diakses, menampilkan data terakhir.</span>}
            <button type="button" onClick={() => void refresh()} disabled={loading} className="font-medium text-cyan underline-offset-4 hover:underline disabled:text-mute">
              {loading ? 'Memuat data…' : 'Muat ulang data'}
            </button>
          </p>
        )}

        <div ref={barRef} data-reveal="up" className="mt-10 flex flex-col gap-2 rounded-lg border border-line bg-panel/80 p-2 [--d:150ms] sm:flex-row sm:items-center sm:justify-between">
          <div className="relative sm:w-80">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama"
              aria-label="Cari member"
              className="h-10 w-full rounded-md border border-line bg-ink pl-9 pr-3 text-sm text-white placeholder:text-mute focus:border-cyan/60 focus:outline-none"
            />
          </div>
          <div role="group" aria-label="Filter peran" className="flex flex-wrap gap-1">
            {filters.map(({ value, n }) => {
              const selected = active === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  aria-pressed={selected}
                  className={cn(
                    'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors sm:flex-none sm:px-4',
                    selected ? 'bg-gradient-to-r from-cyan/15 to-violet/15 text-white ring-1 ring-inset ring-cyan/50' : 'text-dim hover:bg-white/5 hover:text-white',
                  )}
                >
                  {value}
                  <span className={cn('hidden text-xs sm:inline', selected ? 'text-cyan' : 'text-mute')}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="sr-only" aria-live="polite">
          {shown} member ditampilkan
        </p>

        {!data && loading ? (
          <Skeleton />
        ) : !data ? (
          <div role="alert" className="mt-8 rounded-lg border border-dashed border-line px-6 py-12 text-center">
            <p className="text-dim">Daftar member belum bisa dimuat. Cek koneksi lalu coba lagi.</p>
            <button type="button" onClick={() => void refresh()} className="mt-4 text-sm font-medium text-cyan underline-offset-4 hover:underline">
              Coba lagi
            </button>
          </div>
        ) : members.length === 0 ? (
          <p className="mt-8 rounded-lg border border-dashed border-line px-6 py-12 text-center text-dim">Belum ada member yang terdaftar.</p>
        ) : groups.length === 0 ? (
          <div className="mt-8 rounded-lg border border-dashed border-line px-6 py-12 text-center">
            <p className="text-dim">{query ? `Nggak ada member yang cocok dengan “${query}”.` : `Belum ada member dengan peran ${active}.`}</p>
            <button type="button" onClick={reset} className="mt-4 text-sm font-medium text-cyan underline-offset-4 hover:underline">
              Reset pencarian
            </button>
          </div>
        ) : (
          <div className="mt-12 space-y-12">
            {groups.map(({ role, list }) => (
              <Group key={role} role={role} list={list} onOpen={(m) => setOpenId(m.id)} />
            ))}
          </div>
        )}
      </div>

      {opened && <ProfileModal key={opened.id} member={opened} onClose={() => setOpenId(null)} />}
    </section>
  );
}
