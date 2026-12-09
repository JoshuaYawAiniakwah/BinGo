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
