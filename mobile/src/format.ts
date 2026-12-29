import type { JobStatus, LoadSize } from './types';

// Prices are whole pesewas on the server (1250 = GH₵12.50)
export function formatPrice(pesewas: number): string {
  return `GH₵${(pesewas / 100).toFixed(2)}`;
}

// Turns what someone typed in cedis ("25" or "25.50") into pesewas, or null if it is not a sensible price
export function parseCedis(text: string): number | null {
  const value = Number.parseFloat(text.replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0 || value > 1000) return null;
  return Math.round(value * 100);
}

export const LOAD_SIZE_LABELS: Record<LoadSize, string> = {
  small: 'Small load',
  half: 'Half a tricycle',
  full: 'Full tricycle',
  extra_large: 'More than one tricycle',
};

export const STATUS_LABELS: Partial<Record<JobStatus, string>> = {
  accepted: 'Accepted',
  on_the_way: 'On the way',
  arrived: 'Arrived',
  collected: 'Collected',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_collectors_found: 'No collector found',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "28 Dec 2026"
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}
