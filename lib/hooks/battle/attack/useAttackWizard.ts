'use client';

import { useMemo, useReducer } from 'react';

import { useAttackActions } from '@/lib/hooks/battle/attack/actions/useAttackActions';
import {
    aimView,     ammoView,
    hitsUnknownDefense,
judgedTargets,
    riderView,
} from '@/lib/hooks/battle/attack/attack-view';
import { useAttackSteps } from '@/lib/hooks/battle/attack/useAttackSteps';
import { useAttackSubmit } from '@/lib/hooks/battle/attack/useAttackSubmit';
import { useAttackTargets } from '@/lib/hooks/battle/attack/useAttackTargets';
import { useSegmentTargets } from '@/lib/hooks/battle/attack/useSegmentTargets';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import { attackCounter } from '@/lib/utils/battle/attack/attacks-left';
import { critDoublesDice } from '@/lib/utils/battle/attack/crit/dice';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { canUseInspiration } from '@/lib/utils/battle/attack/inspiration';
import {
    attackFlow,
    initialAttackFlow,
    strikeMode,
} from '@/lib/utils/battle/flows';
import type { AttackFlowState } from '@/lib/utils/battle/flows/attack/flow-types';
import { weaponPreview } from '@/lib/utils/battle/view';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

/** A crit that doubles the dice asks for every damage die twice */
function withCritDice<S extends AttackFlowState>(
    state: S,
    rules: Parameters<typeof critDoublesDice>[0]
): S {
    const doubled =
        state.step === 'damage' &&
        state.strikes[state.index]?.outcome === 'crit' &&
        critDoublesDice(rules, true);

    return doubled
        ? { ...state, diceSlots: [...state.diceSlots, ...state.diceSlots] }
        : state;
}

const attackCountOf = (
    attacker: BattleParticipant,
    { battle }: ReturnType<typeof useBattleSceneData>
) => attackCounter(attacker, battle.initiativeOrder, battle.rules);

export function useAttackWizard(
    attacker: BattleParticipant | null,
    onDone?: () => void,
    { systemInput = false }: { systemInput?: boolean } = {}
) {
    const scene = useBattleSceneData();

    const { dice, secondDie, serverJudged, sceneState } = useBattleRules();

    const [state, dispatch] = useReducer(attackFlow, initialAttackFlow);

    const order = scene.battle.initiativeOrder;

    const { rules } = scene.battle;

    const attackPools = useMemo(() => {
        const blocked = ruleSystemOf(rules).combat.attackBlocked;

        const all = (attacker?.battleData.attacks ?? [])
            .filter((a) => !attacker || !blocked?.(attacker, a, rules))
            .map((a) => (attacker ? effectiveAttack(attacker, a) : a));

        return {
            main: all.filter((a) => a.hand !== 'off'),
            off: all.filter((a) => a.hand === 'off'),
        };
    }, [attacker, rules]);

    const attacks = state.offHand ? attackPools.off : attackPools.main;

    const attack =
        attacks.find((a) => (a.id ?? a.name) === state.attackId) ?? null;

    const { targets, enemyTargets, cover, unreachable, visible } =
        useAttackTargets(attacker, attack, state.step);

    const byId = (id: string) => order.find((p) => p.basicInfo.id === id);

    const map = scene.battle.map;

    const { steps, estimate } = useAttackSteps({
        attacker,
        attack,
        state,
        cover,
        scene,
    });

    const isOpen = state.step !== 'closed';

    const previews = useMemo(
        () =>
            attacker && isOpen
                ? Object.fromEntries(
                      attacks.map((a) => [
                          a.id ?? a.name,
                          weaponPreview(attacker, a, scene.battle.rules, order),
                      ])
                  )
                : {},
        [attacker, attacks, order, isOpen, scene.battle.rules]
    );

    const { target, weaponTargets } = judgedTargets(
        serverJudged ? attacker : null,
        attack,
        isOpen ? attacks : [],
        rules
    );

    const currentStrike = state.strikes[state.index];

    const currentMode = strikeMode(state, currentStrike);

    const attackCtx = {
        order,
        round: scene.battle.currentRound,
        map,
        rules: scene.battle.rules,
    };

    useAttackSubmit({ attacker, attack, flow: { state, dispatch }, onDone });

    const cunningOffer = useMemo(
        () =>
            attacker && !state.offHand && isOpen
                ? ruleSystemOf(
                      scene.battle.rules
                  ).combat.attack?.riderOptions?.(
                      attacker,
                      scene.battle.currentRound
                  )
                : null,
        [
            attacker,
            state.offHand,
            isOpen,
            scene.battle.currentRound,
            scene.battle.rules,
        ]
    );

    const view = {
        rules: scene.battle.rules,
        cunning: riderView(cunningOffer, state.cunningStrike),
        attacker,
        ammo: ammoView(attacker, attacks),
        attack,
        attacks,
        pools: attackPools,
        targets,
        steps,
        estimate,
        cover,
        unreachable,
        unknownDefense: hitsUnknownDefense(state.strikes, order, scene.viewer),
        previews,
        dice,
        secondDie,
        serverJudged,
        judged: {
            target,
            sceneState,
            attackerSide: attacker?.basicInfo.side,
            weaponTargets,
        },
        ...aimView(scene, attacker, attack, state),
        rollMode: currentMode,
        forcedMode: currentStrike?.forced,
        inspirationAvailable: canUseInspiration(attacker, scene.battle.rules),
        offHand: !!state.offHand,
        counter:
            attacker && !state.offHand ? attackCountOf(attacker, scene) : null,
        canSelectAllEnemies:
            enemyTargets.length > 1 && state.maxTargets >= enemyTargets.length,
    };

    const actions = useAttackActions({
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
    });

    const segments = useSegmentTargets(attacker, attack, onDone);

    return {
        segments,
        state: withCritDice(state, scene.battle.rules),
        view,
        actions,
    };
}
