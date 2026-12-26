import { describe, expect, it } from 'vitest';

import { wfrpAbilitiesOf } from '../../combat/participant';
import { applyWfrpConditionTo } from '../../conditions/apply';
import { withConditionRule } from '../../conditions/condition-rules';
import { conditionLevel } from '../../conditions/levels';
import { wfrpMoveTest } from '../move-test';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const from = { x: 1, y: 1 };

const to = { x: 4, y: 1 };

const bearer = (withRule = true): BattleParticipant => {
    const p = makeParticipant({ id: 'a', hp: 10, maxHp: 20 });

    const base: BattleParticipant = {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS, {
                ap: { head: 0, arm: 0, body: 0, leg: 0 },
            }),
        },
        battleData: { ...p.battleData, position: to, movementUsed: 3 },
    };

    const state = applyWfrpConditionTo(base, {
        key: 'entangled',
        levels: 1,
        round: 1,
        sourceName: textRef('battleWfrp.log.removed', { target: 'x', condition: 'y' }),
    }).participant;

    return withRule
        ? withConditionRule(state, 'entangled', {
              moveTest: {
                  test: 'athletics',
                  onFail: { condition: 'prone' },
              },
          })
        : state;
};

const run = (p: BattleParticipant, rng: () => number) =>
    wfrpMoveTest({
        participants: [p],
        round: 2,
        rng,
        rules: WFRP_RULES,
        mover: p,
        start: from,
        path: [{ x: 2, y: 1 }, { x: 3, y: 1 }, to],
        cost: 3,
    });

const first = (r: ReturnType<typeof run>) => r.participants[0];

describe('wfrpMoveTest', () => {
    it('a failed test stops the mover at the start, prone, movement spent', () => {
        const out = first(run(bearer(), () => 0.99));

        expect(out.battleData.position).toEqual(from);
        expect(out.battleData.movementUsed).toBeGreaterThanOrEqual(3);
        expect(conditionLevel(out, 'prone')).toBe(1);
    });

    it('a passed test leaves the move as it was', () => {
        const out = first(run(bearer(), () => 0));

        expect(out.battleData.position).toEqual(to);
        expect(conditionLevel(out, 'prone')).toBe(0);
    });

    it('no rule, no test', () => {
        const r = run(bearer(false), () => 0.99);

        expect(first(r).battleData.position).toEqual(to);
        expect(r.messages).toHaveLength(0);
    });

    it('does nothing once the condition is gone', () => {
        const gone = withConditionRule(bearer(), 'entangled', {
            moveTest: { test: 'athletics', onFail: { condition: 'prone' } },
        });

        const cleared = {
            ...gone,
            battleData: { ...gone.battleData, activeEffects: [] },
        };

        expect(first(run(cleared, () => 0.99)).battleData.position).toEqual(to);
    });
});
