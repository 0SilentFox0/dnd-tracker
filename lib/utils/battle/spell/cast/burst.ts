import {
    findParticipant,
    isActive,
    isObject,
} from '@/lib/utils/abilities/engine/core/participants';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { cellsOf, footprintDistance } from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { burstsOf } from '@/lib/utils/battle/spell/cast/effect-queries';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { rollDice } from '@/lib/utils/common/dice';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { GridPoint } from '@/types/battle/grid';

const DICE_COUNT = /^(\d+)d(\d+)$/;

const scaled = (dice: string, extra: number) => {
    const m = DICE_COUNT.exec(dice);

    return m && extra > 0 ? `${Number(m[1]) + extra}d${m[2]}` : dice;
};

interface BurstInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    centreId: string | undefined;
    targetIds?: string[];
    aim?: GridPoint;
    /** `early` bursts centre on the target; `late` ones (self/aim) wait for the push and teleport */
    phase?: 'early' | 'late';
    spell: { id: string; name: string };
    saveDc: number | undefined;
    upcastSteps: number;
}

export function applyBursts({
    flow,
    effects,
    casterId,
    centreId,
    targetIds = [],
    aim,
    phase = 'early',
    spell,
    saveDc,
    upcastSteps,
}: BurstInput): void {
    const { map, rules, round, rng, ownCasts } = flow.ctx;

    const grid = gridOf(map);

    for (const { effect, index } of burstsOf(effects)) {
        const mode = effect.centre ?? 'target';

        if ((mode === 'target') !== (phase === 'early')) continue;

        const centreOf = mode === 'self' ? casterId : centreId;

        const centre = centreOf ? findParticipant(flow.ps, centreOf) : undefined;

        if (mode === 'aim' ? !aim : !centre) continue;

        const origin = !map
            ? []
            : mode === 'aim' && aim
              ? [aim]
              : centre && isOnMap(centre)
                ? cellsOf(centre, grid)
                : [];

        const skipped = new Set(
            effect.excludeTargets
                ? [...targetIds, ...(mode === 'self' ? [casterId] : [])]
                : []
        );

        const victims = flow.ps.filter(
            (p) =>
                isActive(p) &&
                !isObject(p) &&
                !skipped.has(p.basicInfo.id) &&
                ((mode === 'target' && p.basicInfo.id === centre?.basicInfo.id) ||
                    (origin.length > 0 &&
                        isOnMap(p) &&
                        footprintDistance(origin, cellsOf(p, grid), grid) *
                            cellFeetOf(rules) <=
                            effect.radiusFeet))
        );

        const rolled = String(
            rollDice(
                scaled(effect.dice, (effect.upcastDice ?? 0) * upcastSteps),
                rng
            )
        );

        for (const v of victims) {
            const fired = fireTrigger(
                flow.ps,
                {
                    casterId,
                    spellId: spell.id,
                    spellName: spell.name,
                    ...(saveDc !== undefined && { dc: saveDc }),
                    side: 'all',
                    hitKey: `burst:${spell.id}:${index}`,
                    dice: rolled,
                    origin,
                },
                effect.trigger,
                'onTurnStart',
                v.basicInfo.id,
                { map, round, rng, rules, ownCasts }
            );

            flow.ps = fired.participants;
            flow.messages.push(...fired.messages);
        }
    }
}
