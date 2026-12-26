import { asRecord } from './json';

/** Lenient readers of foreign JSON: a value of another type reads as empty */
export const object = asRecord;

export const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export const num = (v: unknown): number | undefined =>
    typeof v === 'number' && Number.isFinite(v) ? v : undefined;
