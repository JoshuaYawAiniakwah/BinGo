export type LoadSize = 'small' | 'half' | 'full' | 'extra_large';

export type JobStatus =
  | 'searching'
  | 'accepted'
  | 'on_the_way'
  | 'arrived'
  | 'collected'
  | 'completed'
  | 'cancelled'
  | 'no_collectors_found';

// A job the collector is still working on
export const ACTIVE_JOB_STATUSES: JobStatus[] = ['accepted', 'on_the_way', 'arrived', 'collected'];

// A resident's request that has not finished yet (it may still be searching for a collector)
export const RESIDENT_ACTIVE_STATUSES: JobStatus[] = ['searching', ...ACTIVE_JOB_STATUSES];

// While the job is in one of these states, the collector's position can be shown
export const TRACKABLE_STATUSES: JobStatus[] = ['accepted', 'on_the_way', 'arrived'];

export type LatLng = { latitude: number; longitude: number };
