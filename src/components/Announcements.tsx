import { useEffect, useState } from 'react';
import { useSiteData } from '../data/store';
import type { Announcement } from '../data/store';
import { afterIntro, introPlaying } from '../motion';
import { cn, formatDate } from '../utils';
import { Modal } from './Modal';
import { photoSrc } from './Photo';

const SEEN_KEY = 'jaya-seen-announcements'; // per sesi tab
const GATES_MS = 1100; // lama gerbang intro membuka (EXIT_MS di Intro.tsx)

// Cadangan di memori untuk browser yang memblokir penyimpanan.
const seen = new Set<string>();
try {
  (JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[]).forEach((id) => seen.add(id));
} catch {
  // abaikan
}

function markSeen(ids: string[]) {
  ids.forEach((id) => seen.add(id));
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // abaikan
  }
}

/** Masih dalam masa tayang, belum ditutup, urut dari prioritas tertinggi lalu yang terbaru. */
function pending(items: Announcement[]): Announcement[] {
  const now = Date.now();
  return items
    .filter((a) => !seen.has(a.id) && !(a.startAt && Date.parse(a.startAt) > now) && !(a.endAt && Date.parse(a.endAt) < now))
    .sort((a, b) => b.priority - a.priority || b.createdAt.localeCompare(a.createdAt));
}

/** true setelah animasi pembuka selesai (langsung true kalau intro tidak diputar). */
function useIntroFinished(): boolean {
  const [done, setDone] = useState(() => !introPlaying());
  useEffect(() => {
    if (done) return;
    let timer = 0;
    const stop = afterIntro(() => {
      timer = window.setTimeout(() => setDone(true), GATES_MS);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [done]);
  return done;
}

export function Announcements() {
  const { data, live } = useSiteData();
  const ready = useIntroFinished();
  const [batch, setBatch] = useState<Announcement[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    // Hanya dari data segar: salinan lama bisa berisi pengumuman yang sudah dimatikan.
    if (!ready || !live || !data || batch.length) return;
    const open = () => {
      const next = pending(data.announcements);
      if (!next.length) return true;
      // jangan menimpa profil yang sedang (atau akan, lewat link QR) dibuka
      if (document.querySelector('dialog[open]') || window.location.hash.startsWith('#/member/')) return false;
      setIndex(0);
      setBatch(next);
      return true;
    };
    if (open()) return;
    const timer = window.setInterval(() => open() && clearInterval(timer), 500);
    return () => clearInterval(timer);
  }, [ready, live, data, batch.length]);

  const item = batch[index];
  if (!item) return null;
  const many = batch.length > 1;
  const date = formatDate(item.createdAt);

  return (
    <Modal
      labelledBy="announcement-title"
      className="notch max-w-xl"
      onClose={() => {
        markSeen(batch.map((a) => a.id));
        setBatch([]);
      }}
    >
      {(close) => (
        <div className="relative overflow-hidden">
          <div aria-hidden="true" className="ornament-nebula absolute inset-0" />
          <div aria-hidden="true" className="ornament-hex absolute inset-0 opacity-70" />
          <div className="relative px-5 pb-6 pt-7 sm:px-8">
            <p className="flex items-center gap-2.5 pr-12 text-[11px] font-semibold uppercase tracking-[0.35em] text-cyan">
              <span aria-hidden="true" className="hex h-3.5 w-3 bg-gradient-to-b from-cyan to-violet" />
              Official Notice
            </p>

            <div key={item.id} className="modal-item mt-5" aria-live="polite">
              <p className="flex flex-wrap items-center gap-3 text-xs text-mute">
                {item.category && <span className="rounded-sm border border-cyan/40 bg-cyan/10 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-cyan">{item.category}</span>}
                {date && <time dateTime={item.createdAt}>{date}</time>}
              </p>
              <h2 id="announcement-title" className="mt-3 break-words font-display text-4xl font-semibold uppercase leading-none tracking-wide text-white sm:text-5xl">
                {item.title}
              </h2>
              {item.image && <Poster src={item.image} />}
              <p className="mt-4 max-h-[40vh] overflow-y-auto whitespace-pre-line break-words leading-relaxed text-dim">{item.body}</p>
            </div>

            <div className="mt-7 flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
              {many ? (
                <div className="flex items-center justify-center gap-3">
                  <Step label="Pengumuman sebelumnya" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                    ‹
                  </Step>
                  <span className="min-w-12 text-center font-mono text-sm tabular-nums text-dim">
                    {index + 1} / {batch.length}
                  </span>
                  <Step label="Pengumuman berikutnya" disabled={index === batch.length - 1} onClick={() => setIndex(index + 1)}>
                    ›
                  </Step>
                </div>
              ) : (
                <span />
              )}
              <button type="button" onClick={close} data-autofocus className="btn bg-cyan text-ink hover:bg-white">
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Gambar pengumuman, utuh (tidak dipotong). Gagal dimuat → disembunyikan. */
function Poster({ src }: { src: string }) {
  const url = photoSrc(src, 1200);
  const [broken, setBroken] = useState(false);
  if (!url || broken) return null;
  return <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="mt-4 max-h-[45vh] w-full rounded-md border border-line bg-ink/60 object-contain" />;
}

function Step({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn('flex h-10 w-10 items-center justify-center rounded-md border border-line text-xl text-dim transition-colors', disabled ? 'opacity-30' : 'hover:border-cyan/60 hover:text-white')}
    >
      {children}
    </button>
  );
}
