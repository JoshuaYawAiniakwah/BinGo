import { apiFetch } from '../api/client';
import type { LoadSize } from '../types';

export type HistoryStatus = 'completed' | 'cancelled' | 'no_collectors_found';

export type HistoryItem = {
  id: string;
  status: HistoryStatus;
  loadSize: LoadSize;
  address?: string;
  price: number; // pesewas: the agreed price, or the offered one if no deal was made
  paymentStatus: 'unpaid' | 'paid';
  createdAt: string;
  counterpart: { name: string } | null;
  rating: { given: number | null; received: number | null };
};

export type HistoryPage = { items: HistoryItem[]; nextBefore: string | null };

// First page, or the page after the one that ended at "before"
export function fetchHistory(token: string, before?: string | null): Promise<HistoryPage> {
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  return apiFetch<HistoryPage>(`/history${query}`, { token });
}

// Works for both sides: residents rate collectors, and collectors rate residents
export function ratePickup(token: string, requestId: string, score: number) {
  return apiFetch(`/requests/${requestId}/rating`, { method: 'POST', token, body: { score } });
}
