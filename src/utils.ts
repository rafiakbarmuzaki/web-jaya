export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/** "2026-03-09" → "9 Maret 2026". Text that isn't a date is shown as it is. */
export function formatDate(value: string): string {
  const day = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return day ? new Date(+day[1], +day[2] - 1, +day[3]).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : value;
}

/** Resolves a public/ path so it works on any host or sub-folder. */
export function asset(path: string): string {
  return import.meta.env.BASE_URL + path.replace(/^\/+/, '');
}
