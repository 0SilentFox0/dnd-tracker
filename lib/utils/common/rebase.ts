import { isRecord } from './is-record';
import { jsonEqual } from './stable-stringify';

const isNames = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((item) => typeof item === 'string');

/** The edits that led from `was` to `now`, laid over `next`. */
export function rebase<T>(was: T, now: T, next: T): T;
export function rebase(was: unknown, now: unknown, next: unknown): unknown {
    if (jsonEqual(was, now)) return next;

    if (isNames(was) && isNames(now) && isNames(next))
        return [
            ...next.filter((n) => now.includes(n) || !was.includes(n)),
            ...now.filter((n) => !was.includes(n) && !next.includes(n)),
        ];

    if (isRecord(was) && isRecord(now) && isRecord(next))
        return Object.fromEntries(
            [...new Set([...Object.keys(next), ...Object.keys(now)])]
                .filter((key) => key in now || !(key in was))
                .map((key) => [key, rebase(was[key], now[key], next[key])])
                .filter(([, value]) => value !== undefined)
        );

    return now;
}
