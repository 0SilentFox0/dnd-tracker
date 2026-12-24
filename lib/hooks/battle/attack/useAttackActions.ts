import type { AttackActionsContext } from '@/lib/hooks/battle/attack/attack-actions-types';
import { attackOpeners } from '@/lib/hooks/battle/attack/attack-openers';
import {
    rollD20s,
    strikeRollAction,
} from '@/lib/hooks/battle/attack/attack-rolls';
import { attackScope } from '@/lib/hooks/battle/attack/attack-scope';
import type { StrikeRiderEffect } from '@/lib/utils/abilities/schema';
import {
    type AttackMode,
    forcedFor,
    type RollOutcome,
    rollOutcomeOf,
} from '@/lib/utils/battle/flows';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleAttack } from '@/types/battle';

export function useAttackActions(context: AttackActionsContext) {
    const {
        attacker,
        attack,
        flow: { state, dispatch },
        targets: { enemies: enemyTargets, unreachable },
        cunningOffer,
        mode: currentMode,
        attackCtx,
        serverJudged,
        dice,
    } = context;

    const scope = attackScope(context);

    const { byId, describe, preselectAll } = scope;

    const outcomeOf = (d20: number, second?: number): RollOutcome => {
        const target = byId(state.strikes[state.index]?.targetId ?? '');

        if (!attacker || !attack || !target) return 'miss';

        return rollOutcomeOf(attacker, target, attack, attackCtx, {
            d20,
            second,
            mode: currentMode,
        });
    };

    const rollAction = (d20?: number, second?: number) =>
        strikeRollAction(
            { serverJudged, diceSlots: state.diceSlots, outcomeOf },
            d20,
            second
        );

    return {
        ...attackOpeners(context, scope),
        changeWeapon: () => dispatch({ type: 'CHANGE_WEAPON' }),
        selectWeapon: (a: BattleAttack) => {
            dispatch({ type: 'SELECT_WEAPON', ...describe(a) });
            preselectAll(a);
        },
        toggleTarget: (id: string) => dispatch({ type: 'TOGGLE_TARGET', id }),
        confirmTargets: () => {
            const forced = Object.fromEntries(
                state.targetIds.map((id) => {
                    const t = byId(id);

                    return [
                        id,
                        attacker && attack && t
                            ? forcedFor(attacker, t, attack, attackCtx)
                            : undefined,
                    ];
                })
            );

            dispatch({ type: 'CONFIRM_TARGETS', forced });
        },
        selectAllEnemies: () =>
            dispatch({
                type: 'SET_TARGETS',
                ids: enemyTargets
                    .filter((p) => !unreachable.has(p.basicInfo.id))
                    .map((p) => p.basicInfo.id),
            }),
        toggleCunning: (effect: StrikeRiderEffect) =>
            cunningOffer &&
            dispatch({
                type: 'SET_CUNNING_STRIKE',
                effects: cunningOffer.toggle(
                    state.cunningStrike ?? [],
                    effect
                ) as StrikeRiderEffect[],
            }),
        setMode: (mode: AttackMode) => dispatch({ type: 'SET_MODE', mode }),
        setSystemInput: (value: SystemSlot | null) =>
            dispatch({ type: 'SET_SYSTEM_INPUT', value }),
        setInspiration: (value: boolean) => {
            const t = byId(state.strikes[0]?.targetId ?? '');

            const forced =
                attacker && attack && t
                    ? forcedFor(attacker, t, attack, attackCtx, {
                          inspiration: value,
                      })
                    : undefined;

            dispatch({ type: 'SET_INSPIRATION', value, forced });
        },
        roll: (d20: number, second?: number) =>
            dispatch(rollAction(d20, second)),
        aiRoll: () => {
            if (serverJudged) return dispatch(rollAction());

            const { d20, second } = rollD20s(dice, currentMode);

            dispatch(rollAction(d20, second));
        },
        damage: (values: number[]) => dispatch({ type: 'DAMAGE', values }),
        back: () => dispatch({ type: 'BACK' }),
        submit: () => dispatch({ type: 'SUBMIT' }),
        close: () => dispatch({ type: 'CLOSE' }),
    };
}
