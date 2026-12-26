import { FIRE_WAVE_NO_MAP_VICTIMS } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    isTargetable,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    type ActionFlow,
    fireNested,
    getP,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import { dealResistedHits } from '@/lib/utils/battle/damage/resisted-ability-damage';
import {
    apexOf,
    bothOnMap,
    cellsOf,
    closestCell,
    participantsInCells,
    templateCells,
} from '@/lib/utils/battle/grid';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { hexAwayStep } from '@/lib/utils/battle/grid/hex';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function fireWaveVictims(
    map: BattleMapConfig | null | undefined,
    ps: BattleParticipant[],
    attacker: BattleParticipant,
    victimId: string,
    sizeFt: number,
    rules: Ruleset
): string[] {
    const victim = findParticipant(ps, victimId);

    if (!victim) return [];

    const isEnemy = (p: BattleParticipant) =>
        isHostile(map, attacker, p) &&
        p.basicInfo.id !== victimId &&
        isTargetable(p);

    if (!bothOnMap(map, attacker, victim))
        return ps
            .filter(isEnemy)
            .slice(0, FIRE_WAVE_NO_MAP_VICTIMS)
            .map((p) => p.basicInfo.id);

    const grid = gridOf(map);

    const from = cellsOf(attacker, grid);

    const victimCells = cellsOf(victim, grid);

    const vc = closestCell(victimCells, from, grid);

    const ac = apexOf(from, vc, grid);

    const aim =
        grid === 'hex'
            ? hexAwayStep(ac, vc)
            : {
                  x: vc.x + Math.sign(vc.x - ac.x),
                  y: vc.y + Math.sign(vc.y - ac.y),
              };

    const cells = templateCells(
        map,
        { shape: 'cone', size: sizeFt },
        victimCells,
        aim,
        rules
    );

    return participantsInCells(ps, cells, apexOf(victimCells, aim, grid), grid)
        .filter(isEnemy)
        .map((p) => p.basicInfo.id);
}

export function applyFireWave(
    flow: ActionFlow,
    attackerId: string,
    targetId: string,
    hitDamage: number
): void {
    for (const f of findFlags(flow.ps, attackerId, 'fireWave')) {
        const amount = Math.floor((hitDamage * f.percent) / 100);

        if (amount <= 0) continue;

        const victims = fireWaveVictims(
            flow.ctx.map,
            flow.ps,
            getP(flow, attackerId),
            targetId,
            f.size,
            flow.ctx.rules
        );

        const r = dealResistedHits(
            flow.ps,
            victims.map((targetId) => ({ targetId, amount })),
            {
                actorId: attackerId,
                damageType: 'fire',
                rules: flow.ctx.rules,
                rng: flow.ctx.rng,
                round: flow.ctx.round,
                map: flow.ctx.map,
            }
        );

        flow.ps = r.participants;
        flow.messages.push(...r.messages);

        const parts = r.results.map(
            ({ targetId: id, dealt }) =>
                `${getP(flow, id).basicInfo.name} (−${dealt})`
        );

        for (const event of r.events) fireNested(flow, event);

        for (const d of r.downed) settleDowned(flow, d.victimId, attackerId);

        if (parts.length > 0)
            flow.messages.push(
                textRef('battleLog.attack.fireWave', {
                    parts: parts.join(', '),
                })
            );
    }
}
