import type { AttackActionsContext } from '@/lib/hooks/battle/attack/attack-actions-types';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { attackMaxTargets } from '@/lib/utils/battle/attack/max-targets';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { enemiesInReach } from '@/lib/utils/battle/grid';
import type { BattleAttack } from '@/types/battle';

/** What a weapon of the attacker may hit: its targets, its dice, the enemies marked at once */
export function attackScope({
    attacker,
    flow: { dispatch },
    scene: { battle },
    targets: { enemies, visible },
}: AttackActionsContext) {
    const order = battle.initiativeOrder;

    const byId = (id: string) => order.find((p) => p.basicInfo.id === id);

    const hasFlag = (flag: 'attackHitsAllEnemies' | 'chainShot') =>
        !!attacker &&
        findFlags(withSelf(order, attacker), attacker.basicInfo.id, flag)
            .length > 0;

    const hitsAll = hasFlag('attackHitsAllEnemies');

    const chain = hasFlag('chainShot');

    const describe = (a: BattleAttack) => {
        const onMap = !!battle.map && !!attacker?.battleData.position;

        const maxTargets = attacker
            ? attackMaxTargets(attacker, a, { chain, onMap })
            : 1;

        return {
            attackId: a.id ?? a.name,
            maxTargets: hitsAll
                ? Math.max(maxTargets, enemies.length)
                : maxTargets,
            diceSlots: attacker
                ? damageDiceSlots(attacker, a, battle.rules)
                : [6],
        };
    };

    const preselectAll = (chosen: BattleAttack) => {
        if (!hitsAll) return;

        const inReach =
            attacker && battle.map && attacker.battleData.position
                ? enemiesInReach(
                      battle.map,
                      order,
                      attacker,
                      chosen,
                      battle.rules
                  ).filter(visible)
                : enemies;

        dispatch({
            type: 'SET_TARGETS',
            ids: inReach.map((p) => p.basicInfo.id),
        });
    };

    return { byId, hitsAll, describe, preselectAll };
}

export type AttackScope = ReturnType<typeof attackScope>;
