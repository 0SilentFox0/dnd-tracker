import type { z, ZodType } from 'zod';

import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';

/** Entries of a body; a form stays far below, only a map, a scene, a deck or a flood is above */
const FORM_ENTRIES = 20_000;

/** zod declares the flag for its own `validate` only, there is no public option to stop collecting errors */
const STOP_AT_FIRST: z.core.ParseContext<z.core.$ZodIssue> & {
    abortEarly: true;
} = { abortEarly: true };

function hasMoreEntries(value: unknown, limit: number): boolean {
    const queue = [value];

    let left = limit;

    for (let i = 0; i < queue.length; i++) {
        const at = queue[i];

        if (typeof at !== 'object' || at === null) continue;

        const size = Array.isArray(at) ? at.length : Object.keys(at).length;

        left -= size;

        if (left < 0) return true;

        for (const entry of Object.values(at)) queue.push(entry);
    }

    return false;
}

export const isLargeInput = (value: unknown) =>
    hasMoreEntries(value, FORM_ENTRIES);

/** A form gets all its errors; a large input stops at the first wrong part, so junk in it cannot fill the memory with errors. */
export const safeParseInput = <T>(
    schema: ZodType<T>,
    value: unknown
): z.ZodSafeParseResult<T> => {
    const large = isLargeInput(value);

    // an old tab still sends the names of a replaced module; a large input is not walked
    return schema.safeParse(
        large ? value : upgradeLegacyScales(value),
        large ? STOP_AT_FIRST : undefined
    );
};
