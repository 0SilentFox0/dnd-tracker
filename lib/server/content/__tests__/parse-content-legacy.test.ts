import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { parseContent } from '@/lib/server/content/errors';

const schema = z.object({
    effect: z.object({ kind: z.string() }).loose(),
    filler: z.array(z.number()).optional(),
});

const effect = { kind: 'changeMorale', delta: 1 };

describe('parseContent', () => {
    it.each([
        ['an ordinary body', undefined],
        ['a body over the size limit', Array<number>(25_000).fill(0)],
    ])('translates the names of a replaced module in %s', (_, filler) => {
        expect(parseContent(schema, { effect, filler }).effect).toMatchObject({
            kind: 'changeScale',
            scale: 'courage',
        });
    });
});
