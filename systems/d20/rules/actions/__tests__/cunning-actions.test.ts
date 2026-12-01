import { describe, expect, it } from 'vitest';

import { coreActionCost } from '../availability';

import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const withCunning = (actions?: ('dash' | 'disengage' | 'hide')[]) => {
    const p = makeParticipant({
        id: 'me',
        abilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'flag',
                        flag: 'cunningAction',
                        ...(actions && { actions }),
                    },
                ],
            }),
        ],
    });

    return p satisfies BattleParticipant;
};

describe('cunning action subset', () => {
    it('without actions all three become bonus actions', () => {
        const p = withCunning();

        for (const key of ['dash', 'disengage', 'hide'] as const)
            expect(coreActionCost(key, p, [p])).toBe('bonusAction');
    });

    it('actions: [dash] only affects dash', () => {
        const p = withCunning(['dash']);

        expect(coreActionCost('dash', p, [p])).toBe('bonusAction');
        expect(coreActionCost('disengage', p, [p])).toBe('action');
    });
});
