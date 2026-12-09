import { ApiError, apiFetch } from '../api/client';
import { ACTIVE_JOB_STATUSES, type JobStatus, type LoadSize } from '../types';

export type IncomingOffer = {
  id: string;
  round: number;
  price: number; // pesewas
  expiresAt: string;
  request: { id: string; loadSize: LoadSize; address?: string; notes?: string };
};

export type Job = {
  id: string;
  status: JobStatus;
  loadSize: LoadSize;
  address?: string;
  agreedPrice: number | null;
  paymentStatus: 'unpaid' | 'paid';
  resident: { name: string; phone: string } | null;
};

// What the socket sends for offer:new and offer:updated
export type OfferEvent = {
  offer: { id: string; round: number; price: number; expiresAt: string };
  request: { id: string; loadSize: LoadSize; address?: string; notes?: string };
};

export function offerFromEvent(event: OfferEvent): IncomingOffer {
  return {
    id: event.offer.id,
    round: event.offer.round,
    price: event.offer.price,
    expiresAt: event.offer.expiresAt,
    request: {
      id: event.request.id,
      loadSize: event.request.loadSize,
      address: event.request.address,
      notes: event.request.notes,
    },
  };
}

// ---- Profile and availability ----

type ProfileResponse = { profile: { isOnline: boolean } };

// Every collector needs a profile before they can go online. Creates one the first time.
export async function ensureCollectorProfile(token: string): Promise<ProfileResponse> {
  try {
    return await apiFetch<ProfileResponse>('/collectors/me', { token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return apiFetch<ProfileResponse>('/collectors/me/profile', {
        method: 'PUT',
        token,
        body: { vehicleType: 'tricycle' },
      });
    }
    throw err;
  }
}

export function goOnlineOnServer(token: string, latitude: number, longitude: number) {
  return apiFetch('/collectors/me/status', {
    method: 'PATCH',
    token,
    body: { isOnline: true, latitude, longitude },
  });
}

export function goOfflineOnServer(token: string) {
  return apiFetch('/collectors/me/status', {
    method: 'PATCH',
    token,
    body: { isOnline: false },
  });
}

export function sendLocation(token: string, latitude: number, longitude: number) {
  return apiFetch('/collectors/me/location', {
    method: 'PUT',
    token,
    body: { latitude, longitude },
  });
}

// ---- Offers ----

type RawOffer = {
  _id: string;
  round: number;
  price: number;
  expiresAt: string;
  request: { _id: string; loadSize: LoadSize; address?: string; notes?: string } | null;
};

export async function fetchIncomingOffers(token: string): Promise<IncomingOffer[]> {
  const data = await apiFetch<{ offers: RawOffer[] }>('/offers/incoming', { token });
  return data.offers.flatMap((offer) =>
    offer.request
      ? [
          {
            id: offer._id,
            round: offer.round,
            price: offer.price,
            expiresAt: offer.expiresAt,
            request: {
              id: offer.request._id,
              loadSize: offer.request.loadSize,
              address: offer.request.address,
              notes: offer.request.notes,
            },
          },
        ]
      : []
  );
}

export function acceptOffer(token: string, offerId: string) {
  return apiFetch(`/offers/${offerId}/accept`, { method: 'POST', token });
}

export function declineOffer(token: string, offerId: string) {
  return apiFetch(`/offers/${offerId}/decline`, { method: 'POST', token });
}

export function counterOffer(token: string, offerId: string, price: number) {
  return apiFetch(`/offers/${offerId}/counter`, { method: 'POST', token, body: { price } });
}

// ---- The job in progress ----

type RawJob = {
  _id: string;
  status: JobStatus;
  loadSize: LoadSize;
  address?: string;
  agreedPrice: number | null;
  paymentStatus: 'unpaid' | 'paid';
  resident: { name: string; phone: string } | null;
};

export async function fetchCurrentJob(token: string): Promise<Job | null> {
  const mine = await apiFetch<{ requests: { _id: string; status: JobStatus }[] }>(
    '/requests/mine',
    { token }
  );
  const active = mine.requests.find((request) => ACTIVE_JOB_STATUSES.includes(request.status));
  if (!active) return null;

  // The single-request endpoint includes the resident's name and phone
  const { request } = await apiFetch<{ request: RawJob }>(`/requests/${active._id}`, { token });
  return {
    id: request._id,
    status: request.status,
    loadSize: request.loadSize,
    address: request.address,
    agreedPrice: request.agreedPrice,
    paymentStatus: request.paymentStatus,
    resident: request.resident,
  };
}

export function moveJob(token: string, jobId: string, status: 'on_the_way' | 'arrived' | 'collected') {
  return apiFetch(`/requests/${jobId}/status`, { method: 'POST', token, body: { status } });
}

export function recordPayment(token: string, jobId: string) {
  return apiFetch(`/requests/${jobId}/payment`, { method: 'POST', token });
}
