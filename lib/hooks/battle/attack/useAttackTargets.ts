'use client';

import { useMemo } from 'react';

import { AttackType } from '@/lib/constants/battle';
import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/useBattleScene';
import { useInFog } from '@/lib/hooks/battle/scene/useInFog';
import {
    isAirborne,
    isDying,
} from '@/lib/utils/abilities/engine/core/participants';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { attackReachError, lineOfFire } from '@/lib/utils/battle/grid';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { isUp } from '@/lib/utils/battle/participant/state';
import { IN_FOG } from '@/lib/utils/battle/validation/hidden-by-fog';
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

    const inFog = useInFog(attacker);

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
        if (
            step === 'closed' ||
            !attacker ||
            !attack ||
            !map ||
            attackKindOf(attack.type) !== AttackType.RANGED
        )
            return new Set<string>();

        const seen = order.filter((p) => p === attacker || visible(p));

        const candidates = seen.filter((p) => p !== attacker && alive(p));

        return new Set(
            candidates
                .filter((t) => lineOfFire(map, seen, attacker, t).blocked)
                .map((t) => t.basicInfo.id)
        );
    }, [step, attacker, attack, map, order, visible]);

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
            const error = inFog(t)
                ? IN_FOG
                : attackReachError(map, order, attacker, attack, [t], rules);

            if (error) out.set(t.basicInfo.id, error);
        }

        return out;
    }, [step, attacker, attack, map, order, rules, targets, inFog]);

    return { targets, enemyTargets, cover, unreachable, visible };
}
