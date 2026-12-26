import type { UPSEventLog } from './upsService';

export type EventKind = 'outage' | 'restored' | 'test' | 'link' | 'other';

export const eventKind = (name: string): EventKind => {
  const n = name.toLowerCase();
  if (/(ac|mains?|utility|line)\s*(failure|fail|loss)/.test(n)) return 'outage';
  if (/(ac|mains?|utility|line)\s*recovery/.test(n)) return 'restored';
  if (/test/.test(n)) return 'test';
  if (/communication/.test(n)) return 'link';
  return 'other';
};

/** ViewPower writes local time as "2026-12-24 13:35:27". */
export const eventTime = (event: UPSEventLog): number => {
  const [y, mo, d, h = 0, mi = 0, s = 0] = (event.occurTime || '').split(/\D+/).map(Number);
  return new Date(y, mo - 1, d, h, mi, s).getTime();
};

export interface Outage {
  from: number;
  to: number;
}

/** Pairs each failure with the next recovery. A recovery without a recorded failure is not an outage. */
export const findOutages = (events: UPSEventLog[], now: number): Outage[] => {
  const outages: Outage[] = [];
  let from: number | null = null;
  const ordered = events
    .map((e) => ({ at: eventTime(e), kind: eventKind(e.eventName) }))
    .filter((e) => !Number.isNaN(e.at))
    .sort((a, b) => a.at - b.at);
  for (const { at, kind } of ordered) {
    if (kind === 'outage') from ??= at;
    if (kind === 'restored' && from !== null) {
      outages.push({ from, to: at });
      from = null;
    }
  }
  if (from !== null) outages.push({ from, to: now });
  return outages;
};
