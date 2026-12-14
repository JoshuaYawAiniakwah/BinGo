import { apiFetch } from '../api/client';
import {
  RESIDENT_ACTIVE_STATUSES,
  TRACKABLE_STATUSES,
  type JobStatus,
  type LatLng,
  type LoadSize,
} from '../types';

export type NewRequest = {
  loadSize: LoadSize;
  latitude: number;
  longitude: number;
  address: string;
  notes?: string;
  offeredPrice: number; // pesewas
};

export type ActiveRequest = {
  id: string;
  status: JobStatus;
  loadSize: LoadSize;
  address?: string;
  offeredPrice: number;
  agreedPrice: number | null;
  paymentStatus: 'unpaid' | 'paid';
  location: LatLng;
  collector: { name: string; phone: string } | null;
};

// A counter-offer from a collector that is waiting for the resident's answer
export type PendingCounter = {
  id: string;
  round: number;
  price: number; // pesewas
  expiresAt: string;
  collectorName: string;
};

type RawRequest = {
  _id: string;
  status: JobStatus;
  loadSize: LoadSize;
  address?: string;
  offeredPrice: number;
  agreedPrice: number | null;
  paymentStatus: 'unpaid' | 'paid';
  location: { coordinates: number[] };
  collector: { name: string; phone: string } | null;
};

// The server stores points as [longitude, latitude]
function toLatLng(coordinates: number[]): LatLng {
  return { latitude: coordinates[1], longitude: coordinates[0] };
}

export async function createRequest(token: string, input: NewRequest): Promise<{ status: JobStatus }> {
  const data = await apiFetch<{ request: { status: JobStatus } }>('/requests', {
    method: 'POST',
    token,
    body: input,
  });
  return data.request;
}

// The resident's request that is still in progress, if there is one
export async function fetchActiveRequest(token: string): Promise<ActiveRequest | null> {
  const mine = await apiFetch<{ requests: { _id: string; status: JobStatus }[] }>('/requests/mine', {
    token,
  });
  const active = mine.requests.find((request) => RESIDENT_ACTIVE_STATUSES.includes(request.status));
  if (!active) return null;

  // The single-request endpoint includes the collector's name and phone
  const { request } = await apiFetch<{ request: RawRequest }>(`/requests/${active._id}`, { token });
  return {
    id: request._id,
    status: request.status,
    loadSize: request.loadSize,
    address: request.address,
    offeredPrice: request.offeredPrice,
    agreedPrice: request.agreedPrice,
    paymentStatus: request.paymentStatus,
    location: toLatLng(request.location.coordinates),
    collector: request.collector,
  };
}

type RawOffer = {
  _id: string;
  round: number;
  offeredBy: 'resident' | 'collector';
  price: number;
  status: string;
  expiresAt: string;
  collector: { name: string } | null;
};

export async function fetchPendingCounter(
  token: string,
  requestId: string
): Promise<PendingCounter | null> {
  const data = await apiFetch<{ offers: RawOffer[] }>(`/offers/request/${requestId}`, { token });
  const now = Date.now();
  const waiting = data.offers.filter(
    (offer) =>
      offer.status === 'pending' &&
      offer.offeredBy === 'collector' &&
      new Date(offer.expiresAt).getTime() > now
  );
  const latest = waiting[waiting.length - 1];
  if (!latest) return null;
  return {
    id: latest._id,
    round: latest.round,
    price: latest.price,
    expiresAt: latest.expiresAt,
    collectorName: latest.collector?.name ?? 'A collector',
  };
}

// Where the collector is right now (only available while they are coming to you)
export async function fetchCollectorSpot(token: string, requestId: string): Promise<LatLng | null> {
  try {
    const data = await apiFetch<{ collector: { location: { coordinates: number[] } | null } }>(
      `/requests/${requestId}/tracking`,
      { token }
    );
    const coordinates = data.collector.location?.coordinates;
    return coordinates ? toLatLng(coordinates) : null;
  } catch {
    return null;
  }
}

export function isTrackable(status: JobStatus): boolean {
  return TRACKABLE_STATUSES.includes(status);
}

export function cancelRequest(token: string, requestId: string) {
  return apiFetch(`/requests/${requestId}/cancel`, { method: 'POST', token });
}

export function confirmPickup(token: string, requestId: string) {
  return apiFetch(`/requests/${requestId}/confirm`, { method: 'POST', token });
}

export function rateCollector(token: string, requestId: string, score: number) {
  return apiFetch(`/requests/${requestId}/rating`, { method: 'POST', token, body: { score } });
}
