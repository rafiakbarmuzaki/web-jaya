import { lazy, Suspense, useState } from 'react';
import type { Division, Member } from '../data/store';
import { cn, formatDate } from '../utils';
import { Modal } from './Modal';
import { initials, Photo } from './Photo';
import { memberDivision, memberRoles, roleStyle } from './roles';

// Dimuat hanya saat dibuka (membawa pembuat QR Code).
const Nametag = lazy(() => import('./Nametag'));

export function ProfileModal({ member, members, divisions, onClose }: { member: Member; members: Member[]; divisions: Division[]; onClose: () => void }) {
  const [card, setCard] = useState(false);
  const division = memberDivision(member, divisions);
  const roles = memberRoles(member);
  const role = roles[0];
  const style = roleStyle(role);
  const active = /^(aktif|active)$/i.test(member.status);
  const joined = formatDate(member.joinedAt);

  return (
    <Modal labelledBy="profile-name" onClose={onClose} className="notch max-w-3xl">
      {() => card ? (
        <Suspense fallback={<p id="profile-name" role="status" className="px-6 py-24 text-center text-dim">Memuat nametag…</p>}>
          <Nametag member={member} members={members} divisions={divisions} onBack={() => setCard(false)} />
        </Suspense>
      ) : (
        <div className="grid md:grid-cols-[17rem_1fr]">
          <div className="relative overflow-hidden border-b border-line px-6 pb-6 pt-10 text-center md:border-b-0 md:border-r">
            <div aria-hidden="true" className="ornament-nebula absolute inset-0" />
            <div aria-hidden="true" className="ornament-hex absolute inset-0" />
            <div className="relative">
              <div className={cn('mx-auto aspect-square w-44 rounded-lg p-0.5 md:w-full', style.frame)}>
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[7px] bg-panel">
                  <Photo src={member.photo} alt={`Foto ${member.name}`} fallback={<span className={cn('font-display text-7xl', style.text)}>{initials(member.name)}</span>} />
                </div>
              </div>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.35em] text-cyan">Profile</p>
              <h2 id="profile-name" className="mt-2 break-words font-display text-4xl font-semibold uppercase leading-none tracking-wide text-white">
                {member.name}
              </h2>
              <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                {roles.map((r) => (
                  <span key={r} className={cn('rounded-sm px-2 py-1', roleStyle(r).chip)}>
                    {r}
                  </span>
                ))}
                {member.status && (
                  <span className={cn('flex items-center gap-1.5 rounded-sm border border-line px-2 py-1', active ? 'text-white' : 'text-mute')}>
                    <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-mute')} />
                    {member.status}
                  </span>
                )}
              </p>
              {division && (
                <p className={cn('mt-2 flex items-center justify-center gap-2 text-sm font-semibold uppercase tracking-wider', style.text)}>
                  {division.logo && (
                    <span className="h-6 w-6 shrink-0">
                      <Photo src={division.logo} fallback={null} />
                    </span>
                  )}
                  {division.name}
                </p>
              )}
              {joined && <p className="mt-3 text-xs text-mute">Bergabung {joined}</p>}
              <button type="button" onClick={() => setCard(true)} className="btn mt-5 w-full bg-gradient-to-r from-cyan to-blue text-ink">
                Lihat Nametag
              </button>
            </div>
          </div>

          <div className="min-w-0 px-5 py-6 sm:px-7 md:pt-14">
            {member.description && <p className="mb-7 whitespace-pre-line break-words leading-relaxed text-dim">{member.description}</p>}

            <h3 className="flex items-center gap-3 font-display text-xl uppercase tracking-[0.15em] text-white">
              <span aria-hidden="true" className={cn('hex h-3.5 w-3', style.bar)} />
              Games
              <span className="font-sans text-xs text-mute">{member.games.length}</span>
              <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-line to-transparent" />
            </h3>

            {member.games.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-8 text-center text-sm text-mute">Belum ada data game untuk {member.name}.</p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {member.games.map((game, i) => (
                  <li key={game.id} className="modal-item rounded-md border border-line bg-panel/80 px-4 py-3 transition-colors hover:border-cyan/40" style={{ animationDelay: `${150 + Math.min(i, 8) * 60}ms` }}>
                    <p className="break-words font-semibold text-white">{game.name}</p>
                    {(game.ign || game.role) && (
                      <dl className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                        {game.ign && (
                          <div className="flex min-w-0 gap-2">
                            <dt className="text-mute">IGN</dt>
                            <dd className="break-all font-mono text-cyan">{game.ign}</dd>
                          </div>
                        )}
                        {game.role && (
                          <div className="flex min-w-0 gap-2">
                            <dt className="text-mute">Role</dt>
                            <dd className="break-words text-frost">{game.role}</dd>
                          </div>
                        )}
                      </dl>
                    )}
                    {game.note && <p className="mt-1.5 whitespace-pre-line break-words text-sm text-mute">{game.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
