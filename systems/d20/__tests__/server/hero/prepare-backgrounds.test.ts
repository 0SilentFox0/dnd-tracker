import { beforeEach, describe, expect, it, vi } from 'vitest';

const getCachedBackgrounds = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/systems/kit', async () => ({
    ...(await import('@/lib/utils/rules/classes-enabled')),
    getCachedBackgrounds,
}));

import '@/lib/test/install-systems';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import { parseRules } from '@/lib/utils/rules/schema';
import { prepareBackgrounds } from '@/systems/d20/server/hero/load-backgrounds';

const contextOf = (enabled: boolean) =>
    ({
        rules: parseRules({ system: { key: 'dnd5e' }, classes: { enabled } }),
    }) as CampaignSpellContext;

const heroes = (...ids: (string | null)[]) => ({
    characters: ids.map((backgroundId) => ({ backgroundId })) as never,
});

describe('prepareBackgrounds', () => {
    beforeEach(() =>
        getCachedBackgrounds.mockReset().mockResolvedValue([{ id: 'sage' }])
    );

    it('reads the library once for a party', async () => {
        const context = contextOf(true);

        await prepareBackgrounds('c1', context, heroes('sage', 'sage', null));

        expect(getCachedBackgrounds).toHaveBeenCalledExactlyOnceWith('c1');
        expect(Object.keys(context.backgroundsById ?? {})).toEqual(['sage']);
    });

    it('reads nothing when no hero has a background', async () => {
        const context = contextOf(true);

        await prepareBackgrounds('c1', context, heroes(null));

        expect(getCachedBackgrounds).not.toHaveBeenCalled();
        expect(context.backgroundsById).toEqual({});
    });

    it('leaves the context alone in a campaign without classes', async () => {
        const context = contextOf(false);

        await prepareBackgrounds('c1', context, heroes('sage'));

        expect(getCachedBackgrounds).not.toHaveBeenCalled();
        expect(context.backgroundsById).toBeUndefined();
    });
});
