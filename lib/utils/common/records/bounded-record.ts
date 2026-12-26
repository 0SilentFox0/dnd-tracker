import { z } from 'zod';

import { isRecord } from '@/lib/utils/common/records/is-record';

/** The size is checked first: `z.record` with a `.refine` looks through every entry before it refuses a flood. */
export const boundedRecord = <V extends z.ZodType>(
    value: V,
    maxKeys: number,
    key: number | z.ZodString = 64,
    message?: string
) =>
    z.preprocess(
        (input: Record<string, z.input<V>>, ctx) => {
            if (isRecord(input) && Object.keys(input).length > maxKeys)
                ctx.addIssue({ code: 'custom', message });

            return input;
        },
        z.record(typeof key === 'number' ? z.string().max(key) : key, value)
    );
