import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({ prisma: {} }));

import {
    defineCharacterOperation,
    runCharacterOperation,
} from '@/lib/server/characters/operation-runner';

const rules = {
    scales: { list: [{ id: 'secret', visibleTo: 'dm' }] },
};

const answer = { resources: { scales: { secret: 4 } } };

const op = defineCharacterOperation({
    name: 'x',
    action: 'x',
    schema: z.object({}),
    gate: async (ctx) => ctx.access as never,
    run: async () => answer,
});

const run = (isDM: boolean) =>
    runCharacterOperation(
        op,
        {
            campaignId: 'c',
            characterId: 'h',
            access: { isDM, campaign: { rules } } as never,
        },
        {}
    );

describe('an operation that answers with a hero', () => {
    it('cuts the numbers of a hidden scale for a player only', async () => {
        expect(await run(false)).toEqual({ resources: { scales: {} } });
        expect(await run(true)).toEqual(answer);
    });
});
