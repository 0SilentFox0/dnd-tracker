import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    replaceParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { savesOf } from '@/lib/utils/battle/saves/access';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

const heldEffect = (hostId: string) => (e: ActiveEffect) =>
    e.offMap?.mode === 'engulfed' && e.offMap.hostId === hostId;

export const heldBy = (
    ps: readonly BattleParticipant[],
    hostId: string
): BattleParticipant[] =>
    ps.filter((p) => p.battleData.activeEffects.some(heldEffect(hostId)));

const withSwallowDamage = (
    p: BattleParticipant,
    amount: number | undefined
): BattleParticipant => {
    const battleData = { ...p.battleData };

    if (amount === undefined) delete battleData.swallowDamage;
    else battleData.swallowDamage = amount;

    return { ...p, battleData };
};

/** Counts damage a swallower takes from a creature it currently holds (only holds that can make it regurgitate). */
export function trackSwallowDamage(
    ps: BattleParticipant[],
    event: AbilityEvent
): BattleParticipant[] {
    if (event.type !== 'damageTaken' || !event.actorId || event.amount <= 0)
        return ps;

    const { actorId, targetId, amount } = event;

    const holds = findParticipant(ps, actorId)?.battleData.activeEffects.some(
        (e) => heldEffect(targetId)(e) && e.offMap?.regurgitate
    );

    if (!holds) return ps;

    return updateParticipant(ps, targetId, (h) =>
        withSwallowDamage(h, (h.battleData.swallowDamage ?? 0) + amount)
    );
}

/** The window of "damage in a single turn" restarts when the swallower's own turn begins. */
export const resetSwallowDamage = (p: BattleParticipant): BattleParticipant =>
    p.battleData.swallowDamage === undefined
        ? p
        : withSwallowDamage(p, undefined);

export interface SwallowCtx {
    round: number;
    rng: () => number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

/** At the end of a turn, a swallower that reached its damage threshold makes a save or releases everyone it holds, prone; placement is left to `settleReturns`. */
export function regurgitateAtTurnEnd(
    participants: BattleParticipant[],
    ctx: SwallowCtx
): { participants: BattleParticipant[]; messages: LogLine[] } {
    let ps = participants;

    const messages: LogLine[] = [];

    for (const host of participants) {
        if (!host.battleData.swallowDamage) continue;

        const hostId = host.basicInfo.id;

        const held = heldBy(ps, hostId);

        const cfg = held
            .flatMap((p) => p.battleData.activeEffects)
            .find((e) => heldEffect(hostId)(e) && e.offMap?.regurgitate)
            ?.offMap?.regurgitate;

        const amount = host.battleData.swallowDamage;

        const current = findParticipant(ps, hostId) ?? host;

        if (!cfg || held.length === 0) {
            ps = replaceParticipant(ps, withSwallowDamage(current, undefined));
            continue;
        }

        if (amount < cfg.damage) {
            ps = replaceParticipant(ps, withSwallowDamage(current, undefined));
            continue;
        }

        const saves = savesOf(ctx.rules);

        const res = saves.roll({
            target: current,
            ability: saves.threat.regurgitate,
            dc: cfg.dc,
            participants: ps,
            rules: ctx.rules,
            rng: ctx.rng,
            round: ctx.round,
            map: ctx.map,
            vsSpell: false,
            source: {
                creatureType: host.abilities.creatureType,
                conditions: [],
            },
        });

        ps = applyRollUses(ps, res.uses, ctx.round);
        ps = replaceParticipant(
            ps,
            withSwallowDamage(findParticipant(ps, hostId) ?? current, undefined)
        );

        if (res.rollModLines) messages.push(...res.rollModLines);

        const refs = {
            name: host.basicInfo.name,
            total: res.total,
            dc: cfg.dc,
        };

        // here the save is the swallower's: without saves the swallowed must still get out
        if (res.success && !saves.absent) {
            messages.push(textRef('battleLog.turn.keptDown', refs));
            continue;
        }

        messages.push(textRef('battleLog.turn.regurgitated', refs));

        for (const p of held) {
            ps = updateParticipant(
                ps,
                p.basicInfo.id,
                (x) => removeEffects(x, heldEffect(hostId)).participant
            );
            ps = ruleSystemOf(ctx.rules).conditionSet.apply(
                ps,
                p.basicInfo.id,
                {
                    key: 'prone',
                    rounds: 10,
                    permanent: true,
                    source: {
                        participantId: hostId,
                        name: host.basicInfo.name,
                    },
                    sourceName: host.basicInfo.name,
                    timedKey: `regurgitate:prone@${hostId}`,
                    round: ctx.round,
                    rules: ctx.rules,
                    rng: ctx.rng,
                }
            ).participants;
        }
    }

    return { participants: ps, messages };
}
