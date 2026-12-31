// Unduhan PNG dan PDF dari canvas yang sama dengan tampilan layar.
import type { Card } from './card';
import { draw, H, W } from './draw';
import type { Images, Side } from './draw';

// CR80 potret dalam point (1 mm = 72 / 25,4 pt)
const PAGE_W = ((54 * 72) / 25.4).toFixed(2);
const PAGE_H = ((85.6 * 72) / 25.4).toFixed(2);

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat gambar'))), type, quality));

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const fileName = (card: Card, suffix: string) =>
  `nametag-${(card.memberId || card.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${suffix}`;

export async function downloadPng(card: Card, images: Images, side: Side) {
  const canvas = document.createElement('canvas');
  draw(canvas, side, card, images);
  save(await toBlob(canvas, 'image/png'), `${fileName(card, side === 'front' ? 'depan' : 'belakang')}.png`);
}

/** PDF 2 halaman (depan, belakang) berukuran persis kartu; cukup untuk gambar JPEG, tanpa library. */
export async function downloadPdf(card: Card, images: Images) {
  const jpegs = await Promise.all(
    (['front', 'back'] as const).map(async (side) => {
      const canvas = document.createElement('canvas');
      draw(canvas, side, card, images, false);
      return new Uint8Array(await (await toBlob(canvas, 'image/jpeg', 0.95)).arrayBuffer());
    }),
  );

  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, dict: string, stream?: Uint8Array) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${dict}\n`);
    if (stream) {
      push('stream\n');
      push(stream);
      push('\nendstream\n');
    }
    push('endobj\n');
  };

  push('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>');
  object(2, `<< /Type /Pages /Kids [${jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${jpegs.length} >>`);
  jpegs.forEach((jpeg, i) => {
    const page = 3 + i * 3;
    const paint = encoder.encode(`q ${PAGE_W} 0 0 ${PAGE_H} 0 0 cm /Im Do Q`);
    object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /XObject << /Im ${page + 2} 0 R >> >> /Contents ${page + 1} 0 R >>`);
    object(page + 1, `<< /Length ${paint.length} >>`, paint);
    object(page + 2, `<< /Type /XObject /Subtype /Image /Width ${W * 2} /Height ${H * 2} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  });
  const xref = length;
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  offsets.slice(1).forEach((at) => push(`${String(at).padStart(10, '0')} 00000 n \n`));
  push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);

  save(new Blob(parts, { type: 'application/pdf' }), `${fileName(card, 'cetak')}.pdf`);
}
