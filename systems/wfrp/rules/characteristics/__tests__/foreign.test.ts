import { describe, expect, it } from 'vitest';

import { DEFAULT_CHARACTERISTICS } from '../keys';
import { reconcileCharacteristics, redactCharacteristics } from '../reconcile';

import { recomputeTalentStats } from '@/systems/wfrp/server/talent-stats';

const FOREIGN = { zzz: { marks: 2 }, wfrpmodule: [1] };

const stored = {
    ...DEFAULT_CHARACTERISTICS,
    corruption: { points: 2, mutations: [] },
    ...FOREIGN,
};

const save = (incoming: object, isDM: boolean) =>
    reconcileCharacteristics(stored, incoming, {
        isDM,
        baseline: undefined,
    });

describe('characteristics keys the base does not know', () => {
    it.each([true, false])('survive a sheet save, isDM: %s', (isDM) => {
        const next = save({ ...DEFAULT_CHARACTERISTICS, move: 5 }, isDM);

        expect(next).toMatchObject({
            ...FOREIGN,
            corruption: stored.corruption,
        });
    });

    it.each([true, false])(
        'are never taken from the client, isDM: %s',
        (isDM) => {
            const next = save(
                { ...DEFAULT_CHARACTERISTICS, zzz: 'forged', other: 1 },
                isDM
            );

            expect(next).toMatchObject(FOREIGN);
            expect(next).not.toHaveProperty('other');
        }
    );

    it('do not bring back an own field that the save dropped', () => {
        const next = reconcileCharacteristics(
            {
                ...stored,
                career: { careerId: 'c1', tier: 1, ticks: [] },
                talentStats: { fortune: 1 },
            },
            DEFAULT_CHARACTERISTICS,
            { isDM: true, baseline: undefined }
        );

        expect(next).not.toHaveProperty('career');
        expect(next).not.toHaveProperty('talentStats');
    });

    it('survive the talent stats recompute', async () => {
        const next = await recomputeTalentStats(stored, {
            db: { feat: {} } as never,
            campaignId: 'camp',
        });

        expect(next).toMatchObject(FOREIGN);
    });

    it('are shown to the DM and the owner only', () => {
        const seen = (viewer: { isDM: boolean; isOwner: boolean }) =>
            redactCharacteristics(stored, viewer);

        expect(seen({ isDM: true, isOwner: false })).toMatchObject(FOREIGN);
        expect(seen({ isDM: false, isOwner: true })).toMatchObject(FOREIGN);
        expect(seen({ isDM: false, isOwner: false })).toEqual(
            DEFAULT_CHARACTERISTICS
        );
    });
});
