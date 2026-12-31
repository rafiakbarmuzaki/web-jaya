import { useEffect, useMemo, useRef, useState } from 'react';
import type { Division, Member } from '../data/store';
import { buildCard } from '../nametag/card';
import { draw, loadAssets } from '../nametag/draw';
import type { Images, Side } from '../nametag/draw';
import { downloadPdf, downloadPng } from '../nametag/export';
import { cn } from '../utils';

/** Digital Nametag: dua sisi yang bisa dibalik, bisa diunduh PNG / PDF. */
export default function Nametag({ member, members, divisions, onBack }: { member: Member; members: Member[]; divisions: Division[]; onBack: () => void }) {
  // Kunci teks: kartu digambar ulang hanya kalau isinya benar-benar berubah (data dimuat ulang tiap 5 menit).
  const key = JSON.stringify(buildCard(member, members, divisions));
  const card = useMemo(() => JSON.parse(key) as ReturnType<typeof buildCard>, [key]);
  const [images, setImages] = useState<Images | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const front = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let current = true;
    void loadAssets(card).then((loaded) => {
      if (!current) return;
      draw(front.current!, 'front', card, loaded);
      draw(back.current!, 'back', card, loaded);
      setImages(loaded);
    });
    return () => {
      current = false;
    };
  }, [card]);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      console.error(e);
      setError('Unduhan gagal. Coba lagi, atau pakai browser lain.');
    } finally {
      setBusy(false);
    }
  };
  const png = (side: Side) => run(() => downloadPng(card, images!, side));
  const secondary = 'btn border border-line bg-panel px-4 text-white hover:border-cyan/60 disabled:opacity-50';

  return (
    <div className="px-4 pb-6 pt-5 sm:px-8">
      <button type="button" onClick={onBack} data-autofocus className="h-10 text-sm font-medium text-cyan underline-offset-4 hover:underline">
        ← Kembali ke profil
      </button>
      <h2 id="profile-name" className="mt-1 text-center font-display text-3xl uppercase tracking-[0.15em] text-white">
        Member ID Card
      </h2>

      <div className="card-scene mx-auto mt-5">
        <button
          type="button"
          onClick={() => setFlipped(!flipped)}
          aria-label={`Nametag ${card.name}, ${card.role}${card.role2 ? ` dan ${card.role2}` : ''}${card.division ? ` ${card.division}` : ''}, ${card.memberId}. Sisi ${flipped ? 'belakang' : 'depan'}. Balik kartu.`}
          className={cn('card-flip', flipped && 'is-flipped', images && 'is-ready')}
        >
          <canvas ref={front} className="card-face" />
          <canvas ref={back} className="card-face card-back" />
        </button>
        {!images && <p role="status" className="absolute inset-0 flex items-center justify-center text-sm text-mute">Menyiapkan kartu…</p>}
      </div>

      <div className="mx-auto mt-6 flex max-w-md flex-wrap justify-center gap-2.5">
        <button type="button" onClick={() => setFlipped(!flipped)} className="btn w-full bg-gradient-to-r from-cyan to-blue text-ink">
          Balik kartu · lihat {flipped ? 'depan' : 'belakang'}
        </button>
        <button type="button" disabled={!images || busy} onClick={() => void png('front')} className={cn(secondary, 'flex-1')}>
          PNG depan
        </button>
        <button type="button" disabled={!images || busy} onClick={() => void png('back')} className={cn(secondary, 'flex-1')}>
          PNG belakang
        </button>
        <button type="button" disabled={!images || busy} onClick={() => void run(() => downloadPdf(card, images!))} className={cn(secondary, 'w-full')}>
          PDF siap cetak (depan &amp; belakang)
        </button>
      </div>

      <div className="mx-auto mt-3 max-w-md space-y-1 text-center text-xs text-mute">
        <p>Ukuran kartu 54 × 85,6 mm. Saat mencetak pilih skala 100% (ukuran asli).</p>
        {images && card.photo && !images.photo && <p className="text-gold">Foto tidak bisa dimuat ke kartu. Pakai link Google Drive yang dibagikan publik atau file di public/members/.</p>}
        {!card.url && <p>QR Code belum ditampilkan karena profil ini belum punya alamat publik.</p>}
        {error && (
          <p role="alert" className="text-gold">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
