import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { resolvePicks } from '@/lib/server/battles/mutations/spell/cast-pick';
import type { SpellDefinition } from '@/lib/server/battles/mutations/spell/cast-types';

const unit = (id: string, cr: number, creatureType = 'beast') => ({
    id,
    cr,
    statblock: { creatureType },
});

const deps = {
    loadPool: async () => ({
        units: [unit('wolf', 1), unit('t-rex', 8), unit('imp', 1, 'fiend')],
        races: [],
    }),
} as never;

const definition = (transform: object): SpellDefinition =>
    ({
        effects: [
            {
                kind: 'transform',
                revertAtZero: true,
                duration: { rounds: 5 },
                ...transform,
            },
        ],
    }) as unknown as SpellDefinition;

const run = (
    transform: object,
    data: { pickedId?: string; pickedIds?: Record<string, string> },
    targetIds = ['hero', 'gob']
) =>
    resolvePicks(
        context(),
        deps,
        { casterId: 'hero', ...data } as never,
        definition(transform),
        { targetIds } as never
    );

describe('resolvePicks: transform', () => {
    const per = { options: ['wolf', 't-rex'], perTarget: true };

    it('requires a form for every target', async () => {
        await expect(run(per, { pickedIds: { hero: 'wolf' } })).rejects.toThrow(
            API_ERRORS.BATTLE_SPELL_PICK_REQUIRED
        );
    });

    it('rejects a form outside the menu or CR cap', async () => {
        await expect(
            run(per, { pickedIds: { hero: 'wolf', gob: 'imp' } })
        ).rejects.toThrow(API_ERRORS.BATTLE_SPELL_PICK_INVALID);
        await expect(
            run(
                { pick: { creatureType: 'beast', maxCr: 2 } },
                { pickedId: 't-rex' },
                ['gob']
            )
        ).rejects.toThrow(API_ERRORS.BATTLE_SPELL_PICK_INVALID);
    });

    it('accepts a valid set', async () => {
        await expect(
            run(per, { pickedIds: { hero: 'wolf', gob: 't-rex' } })
        ).resolves.toEqual({});
        await expect(
            run({ pick: { maxCr: 2 } }, { pickedId: 'imp' }, ['gob'])
        ).resolves.toEqual({});
    });
});
