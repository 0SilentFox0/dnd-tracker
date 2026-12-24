import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import { withCharMods } from '../char-stats';
import { woundsBreakdown, woundsMax } from '../derive';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
    readCharacteristics,
} from '../keys';
import { CharacteristicsSchema } from '../schema';
import {
    type TalentFeats,
    talentStatsOf,
    withTalentStats,
} from '../talent-stats';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { planTalentStats } from '@/scripts/templates/systems/wfrp/archive/backfill-talent-stats-plan';
import { preserveServerOwned } from '@/systems/wfrp/rules/characteristics/privacy';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { withStoredTalentStats } from '@/systems/wfrp/server/talent-stats';

const hale = {
    abilities: [
        {
            id: 'a1',
            name: 'Hale Constitution',
            trigger: { event: 'passive' },
            effects: [{ kind: 'modifyStat', stat: 'wfrpT', flat: 5 }],
        },
    ],
};

const feats: TalentFeats = new Map<string, { abilities?: unknown }>([
    ['hale', hale],
    [
        'note',
        {
            abilities: [
                {
                    id: 'a1',
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'note', text: 'x' }],
                },
            ],
        },
    ],
    [
        'timed',
        {
            abilities: [
                {
                    id: 'a1',
                    trigger: { event: 'passive' },
                    effects: [
                        { kind: 'modifyStat', stat: 'wfrpT', percent: 10 },
                    ],
                },
            ],
        },
    ],
]);

const hero = (talents: Record<string, number>): Characteristics => ({
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, t: 35 },
    talents,
});

describe('talentStats cache (CMD-1)', () => {
    it('hale-constitution rank 1 caches +5 T and lifts Wounds by a Toughness Bonus', () => {
        const plain = hero({ hale: 1 });

        const c = withTalentStats(plain, feats);

        expect(c.talentStats).toEqual({ charMods: { t: 5 } });
        expect(woundsMax(plain)).toBe(3 + 2 * 3 + 3);
        expect(woundsMax(c)).toBe(3 + 2 * 4 + 3);
        expect(woundsBreakdown(c)[0].params).toMatchObject({ tb: 4 });
    });

    it('stacks per rank and ignores notes and percent mods', () => {
        expect(talentStatsOf({ hale: 2, note: 1, timed: 1 }, feats)).toEqual({
            charMods: { t: 10 },
        });
    });

    it('undo of the talent drops the cache back to nothing', () => {
        const bought = withTalentStats(hero({ hale: 1 }), feats);

        const undone = withTalentStats({ ...bought, talents: {} }, feats);

        expect(undone.talentStats).toBeUndefined();
        expect(woundsMax(undone)).toBe(woundsMax(hero({})));
    });

    it('a fight folds the talent through modifyStat once, not twice', () => {
        const c = withTalentStats(hero({ hale: 1 }), feats);

        const p = makeParticipant({
            id: 'h',
            abilities: [
                trait([{ kind: 'modifyStat', stat: 'wfrpT', flat: 5 }]),
            ],
        });

        const folded = withCharMods(c, [p], 'h');

        expect(folded.base.t).toBe(40);
        expect(woundsMax(folded)).toBe(3 + 2 * 4 + 3);
    });

    it('survives the read mirror and the schema, and is server-owned', () => {
        const c = withTalentStats(hero({ hale: 1 }), feats);

        expect(readCharacteristics({ characteristics: c }).talentStats).toEqual(
            c.talentStats
        );
        expect(CharacteristicsSchema.parse(c).talentStats).toEqual(
            c.talentStats
        );
        expect(
            preserveServerOwned(c, {
                ...c,
                talentStats: { charMods: { t: 50 } },
            }).talentStats
        ).toEqual(c.talentStats);
    });

    it('withStoredTalentStats reloads the feats of the bought talents', async () => {
        const findMany = vi.fn().mockResolvedValue([{ id: 'hale', ...hale }]);

        const c = await withStoredTalentStats(
            { feat: { findMany } } as never,
            'camp',
            hero({ hale: 1 })
        );

        expect(findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: { in: ['hale'] }, campaignId: 'camp' },
            })
        );
        expect(c.talentStats).toEqual({ charMods: { t: 5 } });
    });
});

describe('backfill plan (CMD-1)', () => {
    const row = (talents: Record<string, number>, extra = {}) => ({
        id: 'c1',
        campaignId: 'camp',
        characteristics: { ...hero(talents), ...extra },
    });

    it('plans a write for a hero without a cache, then nothing on a second pass', () => {
        const [first] = planTalentStats([row({ hale: 1 })], () => feats);

        expect(first.action).toBe('write');
        expect(first.after?.talentStats).toEqual({ charMods: { t: 5 } });

        const [second] = planTalentStats(
            [{ id: 'c1', campaignId: 'camp', characteristics: first.after }],
            () => feats
        );

        expect(second.action).toBe('current');
    });

    it('drops a stale cache and leaves heroes without talents alone', () => {
        const [stale] = planTalentStats(
            [row({}, { talentStats: { charMods: { t: 5 } } })],
            () => feats
        );

        expect(stale.action).toBe('write');
        expect(stale.after).not.toHaveProperty('talentStats');
        expect(planTalentStats([row({})], () => feats)[0].action).toBe(
            'current'
        );
    });
});

describe('writers of talents keep the cache in sync (CMD-1 guard)', () => {
    it.each([
        'systems/wfrpcareers/server/advance-handler.ts',
        'systems/wfrpcreation/server/draft/create-wfrp-draft.ts',
    ])('%s goes through withStoredTalentStats', (file) => {
        expect(readFileSync(file, 'utf8')).toContain('withStoredTalentStats(');
    });
});
