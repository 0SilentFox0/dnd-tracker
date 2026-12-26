'use client';

import { useMemo } from 'react';

import { useShotCover } from '@/lib/hooks/battle/attack/useShotCover';
import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useUnseenPlace } from '@/lib/hooks/battle/scene/useUnseenPlace';
import {
    isAirborne,
    isDying,
} from '@/lib/utils/abilities/engine/core/participants';
import { attackReachError } from '@/lib/utils/battle/grid';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { isUp } from '@/lib/utils/battle/participant/state';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const isTargetableForViewer = (
    p: BattleParticipant,
    visible: (p: BattleParticipant) => boolean
) => !isAirborne(p) && visible(p);

export function useAttackTargets(
    attacker: BattleParticipant | null,
    attack: BattleAttack | null,
    step: string
) {
    const scene = useBattleSceneData();

    const order = scene.battle.initiativeOrder;

    const { visible } = useModeView();

    const isCovered = useShotCover(attacker);

    const unseenPlace = useUnseenPlace(attacker);

    const alive = (p: BattleParticipant) => isUp(p) || isDying(p);

    const map = scene.battle.map;

    const foe = (p: BattleParticipant) =>
        attacker ? isHostile(map, attacker, p) : true;

    const targets = order.filter(
        (p) =>
            alive(p) &&
            isTargetableForViewer(p, visible) &&
            p !== attacker &&
            (foe(p) || scene.battle.campaign?.friendlyFire === true)
    );

    const enemyTargets = targets.filter(foe);

    const cover = useMemo(() => {
        if (step === 'closed' || !attack) return new Set<string>();

        return new Set(
            order
                .filter(
                    (p) => p !== attacker && alive(p) && isCovered(attack, p)
                )
                .map((p) => p.basicInfo.id)
        );
    }, [step, attacker, attack, order, isCovered]);

    const rules = scene.battle.rules;

    const unreachable = useMemo(() => {
        const out = new Map<string, LogLine>();

        if (
            step !== 'target' ||
            !attacker ||
            !attack ||
            !map ||
            !attacker.battleData.position
        )
            return out;

        for (const t of targets) {
            const error =
                unseenPlace(t) ??
                attackReachError(map, order, attacker, attack, [t], rules);

            if (error) out.set(t.basicInfo.id, error);
        }

        return out;
    }, [step, attacker, attack, map, order, rules, targets, unseenPlace]);

    return { targets, enemyTargets, cover, unreachable, visible };
}
