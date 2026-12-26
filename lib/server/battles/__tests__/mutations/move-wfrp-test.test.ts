import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { withConditionRule } from '@/systems/wfrp/rules/conditions/condition-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';
import type { TerrainCell } from '@/types/battle/grid';

const fire: TerrainCell = {
    kind: 'hazard',
    label: 'Fire',
    damage: { amount: 5, type: 'fire' },
};

const bearer = (): BattleParticipant => {
    const base: BattleParticipant = {
        ...hero,
        abilities: {
            ...hero.abilities,
            ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS, {
                ap: { head: 0, arm: 0, body: 0, leg: 0 },
            }),
        },
        combatStats: { ...hero.combatStats, speed: 30 },
        battleData: { ...hero.battleData, position: { x: 0, y: 0 } },
    };

    const state = applyWfrpConditionTo(base, {
        key: 'blinded',
        levels: 1,
        round: 1,
        sourceName: textRef('battleWfrp.log.removed', { target: 'x', condition: 'y' }),
    }).participant;

    return withConditionRule(state, 'blinded', {
        moveTest: { test: 'athletics', onFail: { condition: 'prone' } },
    });
};

describe('wfrp move test in the move mutation', () => {
    it('a failed test does not apply the hazard of the cell it never entered', () => {
        const base = context({
            participants: [
                bearer(),
                {
                    ...goblin,
                    battleData: { ...goblin.battleData, position: { x: 9, y: 4 } },
                },
            ],
        });

        const out = moveMutation(
            {
                ...base,
                rng: () => 0.99,
                meta: {
                    ...base.meta,
                    rules: WFRP_RULES,
                    map: {
                        cols: 10,
                        rows: 5,
                        background: null,
                        opacity: 0.3,
                        terrain: { '2:0': fire },
                    },
                },
            },
            { participantId: 'hero', to: { x: 2, y: 0 } }
        );

        const moved = out.participants.find((p) => p.basicInfo.id === 'hero');

        expect(moved?.battleData.position).toEqual({ x: 0, y: 0 });
        expect(moved?.combatStats.currentHp).toBe(hero.combatStats.currentHp);
        expect(moved?.battleData.hazardHitRound).toBeUndefined();
    });
});
