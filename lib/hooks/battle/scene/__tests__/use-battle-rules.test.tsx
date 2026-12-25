// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BattleSceneDataContext, useBattleRules } from '@/lib/hooks/battle';
import type { BattleSceneData } from '@/lib/hooks/battle/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { sceneOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';

const render = (key: string, momentum?: { ally?: true }) => {
    const value = {
        battle: {
            rules: { ...DEFAULT_RULES, system: { key } },
            system: momentum && sceneOf(momentum),
        },
    } as unknown as BattleSceneData;

    const wrapper = ({ children }: { children: ReactNode }) => (
        <BattleSceneDataContext.Provider value={value}>
            {children}
        </BattleSceneDataContext.Provider>
    );

    return renderHook(() => useBattleRules(), { wrapper }).result.current;
};

describe('useBattleRules', () => {
    it('homm: d20 flags', () => {
        const rules = render('homm');

        expect(rules).not.toHaveProperty('d20Stats');
        expect(rules).toMatchObject({
            dice: 20,
            serverJudged: false,
            spells: true,
            hpLabel: { prefix: null, chip: 'HP' },
            distance: { unit: 'ft', perCell: 5 },
        });
    });

    it('wfrp: d100 flags', () => {
        const rules = render('wfrp', { ally: true });

        expect(rules.sceneState).toEqual(sceneOf({ ally: true }));
        expect(rules.systemKey).toBe('wfrp');
        expect(rules).toMatchObject({
            dice: 100,
            serverJudged: true,
            spells: true,
            tested: true,
            actionEconomy: { bonusAction: false, reaction: false },
            distance: { unit: 'yd', perCell: 2 },
            hpLabel: { prefix: { message: 'gameTerms.stats.wounds' } },
        });
    });
});
