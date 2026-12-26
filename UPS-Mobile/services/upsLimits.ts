import type { UPSWorkInfo } from './upsService';

export type Level = 'ok' | 'warn' | 'alarm';

/** A measuring range. Inside `ok` all is well, inside `warn` it is borderline, beyond that it needs attention. */
export interface Range {
  min: number;
  max: number;
  ok: [number, number];
  warn: [number, number];
}

/** ViewPower sends numbers as text such as "023" or "027.2". */
export const reading = (value: string | number | undefined | null): number | null => {
  const n = typeof value === 'number' ? value : parseFloat(value ?? '');
  return Number.isFinite(n) ? n : null;
};

export const levelOf = (range: Range, value: number): Level => {
  const within = ([from, to]: [number, number]) => value >= from && value <= to;
  return within(range.ok) ? 'ok' : within(range.warn) ? 'warn' : 'alarm';
};

/** 230 V and 120 V countries need different scales. The rating of the UPS tells which one applies. */
export const voltageRange = (info?: Pick<UPSWorkInfo, 'outputRatingVoltage'>): Range => {
  const rating = info?.outputRatingVoltage;
  return rating && rating < 160
    ? { min: 80, max: 140, ok: [104, 128], warn: [96, 134] }
    : { min: 180, max: 260, ok: [210, 240], warn: [200, 250] };
};

const NONE = -Infinity;
const ANY = Infinity;

export interface Measurement {
  id: 'input' | 'frequency' | 'output' | 'load' | 'temperature' | 'battery' | 'runtime';
  unit: string;
  decimals: number;
  value: number | null;
  range: Range;
  level: Level | null;
  /** Which side of the good range the value is on. */
  side: 'low' | 'high' | null;
}

export const measure = (info: UPSWorkInfo): Measurement[] => {
  const volts = voltageRange(info);
  // The output keeps its frequency during an outage, so it tells a 50 Hz grid from a 60 Hz one
  const hertz = (reading(info.outputFrequency) || reading(info.inputFrequency) || 50) > 55 ? 60 : 50;
  const rows: [Measurement['id'], string, number, unknown, Range][] = [
    ['input', 'V', 1, info.inputVoltage, volts],
    ['frequency', 'Hz', 1, info.inputFrequency, { min: hertz - 5, max: hertz + 5, ok: [hertz - 1, hertz + 1], warn: [hertz - 3, hertz + 3] }],
    ['output', 'V', 1, info.outputVoltage, volts],
    ['load', '%', 0, info.outputLoadPercent, { min: 0, max: 100, ok: [NONE, 65], warn: [NONE, 85] }],
    ['temperature', '°C', 0, info.temperatureView, { min: 0, max: 60, ok: [NONE, 40], warn: [NONE, 50] }],
    ['battery', '%', 0, info.batteryCapacity, { min: 0, max: 100, ok: [40, ANY], warn: [20, ANY] }],
    ['runtime', 'min', 0, info.batteryRemainTime, { min: 0, max: 60, ok: [10, ANY], warn: [5, ANY] }],
  ];
  return rows.map(([id, unit, decimals, raw, range]) => {
    const value = reading(raw as string | number | undefined);
    return {
      id, unit, decimals, value, range,
      level: value === null ? null : levelOf(range, value),
      side: value === null ? null : value < range.ok[0] ? 'low' : value > range.ok[1] ? 'high' : null,
    };
  });
};
