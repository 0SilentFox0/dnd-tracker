import type { AttackActionsContext } from '@/lib/hooks/battle/attack/attack-actions-types';
import {
    rollD20s,
    rollDamage,
    strikeRollAction,
} from '@/lib/hooks/battle/attack/attack-rolls';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { StrikeRiderEffect } from '@/lib/utils/abilities/schema';
import { attackMaxTargets } from '@/lib/utils/battle/attack/max-targets';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import {
    type AttackMode,
    forcedFor,
    quickAttackAllowed,
    type RollOutcome,
    rollOutcomeOf,
} from '@/lib/utils/battle/flows';
import { enemiesInReach } from '@/lib/utils/battle/grid';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleAttack } from '@/types/battle';

export function useAttackActions({
    attacker,
    attack,
    pools: attackPools,
    flow: { state, dispatch },
    scene,
    targets: { enemies: enemyTargets, unreachable, visible },
    cunningOffer,
    mode: currentMode,
    attackCtx,
    serverJudged,
    systemInput,
    dice,
}: AttackActionsContext) {
    const order = scene.battle.initiativeOrder;

    const byId = (id: string) => order.find((p) => p.basicInfo.id === id);

    const hitsAll =
        !!attacker &&
        findFlags(
            withSelf(order, attacker),
            attacker.basicInfo.id,
            'attackHitsAllEnemies'
        ).length > 0;

    const chain =
        !!attacker &&
        findFlags(withSelf(order, attacker), attacker.basicInfo.id, 'chainShot')
            .length > 0;

    const describe = (a: BattleAttack) => {
        const onMap = !!scene.battle.map && !!attacker?.battleData.position;

        const maxTargets = attacker
            ? attackMaxTargets(attacker, a, { chain, onMap })
            : 1;

        return {
            attackId: a.id ?? a.name,
            maxTargets: hitsAll
                ? Math.max(maxTargets, enemyTargets.length)
                : maxTargets,
            diceSlots: attacker
                ? damageDiceSlots(attacker, a, scene.battle.rules)
                : [6],
        };
    };

    const preselectAll = (chosen: BattleAttack) => {
        if (!hitsAll) return;

        const inReach =
            attacker && scene.battle.map && attacker.battleData.position
                ? enemiesInReach(
                      scene.battle.map,
                      order,
                      attacker,
                      chosen,
                      scene.battle.rules
                  ).filter(visible)
                : enemyTargets;

        dispatch({
            type: 'SET_TARGETS',
            ids: inReach.map((p) => p.basicInfo.id),
        });
    };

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

    const open = (
        targetId?: string,
        attackId?: string,
        opts: { offHand?: boolean } = {}
    ) => {
        const offHand = !!opts.offHand;

        const pool = offHand ? attackPools.off : attackPools.main;

        const first = pool[0];

        if (!first) return;

        const target = targetId ? byId(targetId) : undefined;

        if (!target) {
            dispatch({
                type: 'OPEN',
                weaponCount: pool.length,
                ...describe(first),
                ...(offHand && { offHand }),
            });
            preselectAll(first);

            return;
        }

        const chosen =
            (attackId && pool.find((a) => (a.id ?? a.name) === attackId)) ||
            first;

        const picked = pool.length === 1 || !!attackId;

        dispatch({
            type: 'OPEN',
            weaponCount: pool.length,
            ...describe(chosen),
            targetIds: [target.basicInfo.id],
            picked,
            ...(offHand && { offHand }),
        });

        if (picked) {
            if (pool.length > 1)
                dispatch({ type: 'SELECT_WEAPON', ...describe(chosen) });

            const forced = attacker
                ? forcedFor(attacker, target, chosen, attackCtx)
                : undefined;

            dispatch({
                type: 'CONFIRM_TARGETS',
                forced: { [target.basicInfo.id]: forced },
            });
        }
    };

    const quickAllowed = (a: BattleAttack) =>
        quickAttackAllowed({
            maxTargets: describe(a).maxTargets,
            hitsAllEnemies: hitsAll,
            systemInput,
        });

    const quick = (targetId: string, attackId?: string) => {
        const pool = attackPools.main;

        const target = byId(targetId);

        const chosen =
            (attackId && pool.find((a) => (a.id ?? a.name) === attackId)) ||
            pool[0];

        if (!attacker || !target || !chosen) return;

        if (!quickAllowed(chosen)) return open(targetId, attackId);

        const info = describe(chosen);

        const forced = forcedFor(attacker, target, chosen, attackCtx);

        const rollMode = forced?.mode ?? 'normal';

        dispatch({
            type: 'OPEN',
            weaponCount: pool.length,
            ...info,
            targetIds: [targetId],
            picked: true,
        });
        dispatch({ type: 'CONFIRM_TARGETS', forced: { [targetId]: forced } });

        const damage = rollDamage(info.diceSlots);

        if (serverJudged)
            return dispatch({
                type: 'QUICK_ROLL',
                outcome: 'hit',
                judge: 'server',
                damage,
            });

        const { d20, second } = rollD20s(dice, rollMode);

        dispatch({
            type: 'QUICK_ROLL',
            d20,
            second,
            outcome: rollOutcomeOf(attacker, target, chosen, attackCtx, {
                d20,
                second,
                mode: rollMode,
            }),
            damage,
        });
    };

    return {
        open,
        quick,
        quickAllowed,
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
