'use client';

import { useState } from 'react';

import {
    blockOf,
    canPay,
    spendOwnAction,
} from '@/lib/utils/battle/economy/access';
import {
    ATTACK_COST,
    GEAR_COST,
} from '@/lib/utils/battle/economy/costs';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import {
    actionPriceText,
    shortReason,
} from '@/lib/utils/battle/view/dock/action-price';
import { dockBudgets } from '@/lib/utils/battle/view/dock/dock-status';
import type { TileCosts } from '@/lib/utils/battle/view/dock/tile-economy';
import { fictionalHero } from '@/lib/utils/rules/magic-layers/cards';
import type { Ruleset } from '@/lib/utils/rules/schema';

/** One act of the sample hero per tile */
const COSTS: Record<keyof TileCosts, ActionCost> = {
    attack: ATTACK_COST,
    magic: { kind: 'main', use: 'spell' },
    ability: { kind: 'main', use: 'ability' },
    bonus: { kind: 'minor', use: 'ability' },
    gear: GEAR_COST,
};

export type PreviewAct = keyof TileCosts;

/** A turn of a sample hero played by the draft's own rules; a changed section starts it over */
export function useBudgetPreview(rules: Ruleset, heroName: string) {
    const section = rules.actionBudgets;

    const [turn, setTurn] = useState(() => ({
        section,
        hero: fictionalHero(heroName),
    }));

    const hero =
        turn.section === section ? turn.hero : fictionalHero(heroName);

    const tiles = Object.fromEntries(
        Object.entries(COSTS).map(([act, cost]) => [
            act,
            {
                blocked: !!blockOf(hero, cost, rules),
                price: actionPriceText(cost, rules),
                reason: shortReason(hero, [cost], rules),
            },
        ])
    ) as TileCosts;

    return {
        budgets: dockBudgets(hero, rules),
        reaction: canPay(hero, { kind: 'reaction' }, rules),
        tiles,
        buy: (act: PreviewAct) => {
            if (canPay(hero, COSTS[act], rules))
                setTurn({
                    section,
                    hero: spendOwnAction(hero, COSTS[act], rules),
                });
        },
        newTurn: () => setTurn({ section, hero: fictionalHero(heroName) }),
    };
}
