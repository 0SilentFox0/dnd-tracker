import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

/** The form after a written save: fields typed since `sent` stay, the rest is the written row's */
export function rebaseForm<T extends object>(
    current: T,
    sent: T,
    written: T
): T {
    const keys = Object.keys({ ...current, ...written }) as (keyof T)[];

    return Object.fromEntries(
        keys.map((key) => [
            key,
            jsonEqual(current[key], sent[key]) ? written[key] : current[key],
        ])
    ) as T;
}
