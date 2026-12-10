import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { isAdjacentInPlay } from '@/lib/utils/battle/grid/adjacency';
import {
    findParticipant,
    isActive,
    isHostile,
    removeEffects,
    replaceParticipant,
    textRef,
    withActiveEffects,
} from '@/lib/utils/battle/kit';
import { canInteract } from '@/lib/utils/battle/participant/off-map';
import { diceAverage, rollDice, rollDie } from '@/lib/utils/common/dice';
import type { ActiveEffect,BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

const NAT_MISS = 1;

const NAT_HIT = 20;

const FISTS: BattleAttack = {
    name: 'Fists',
    type: 'melee',
    attackBonus: 0,
    damageDice: '1',
    damageType: 'bludgeoning',
};

export const breakableEffect = (p: BattleParticipant): ActiveEffect | undefined =>
    p.battleData.activeEffects.find((e) => e.breakable);

/** The actor itself and adjacent non-hostile creatures held by a destructible restraint. */
export function breakFreeTargets(
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined
): BattleParticipant[] {
    return participants.filter(
        (p) =>
            !!breakableEffect(p) &&
            !p.battleData.reserved &&
            (p.basicInfo.id === actor.basicInfo.id ||
                (isActive(p) &&
                    !isHostile(map, actor, p) &&
                    canInteract(actor, p) &&
                    isAdjacentInPlay(map, actor, p)))
    );
}

const bestAttack = (actor: BattleParticipant): BattleAttack => {
    const attacks = actor.battleData.attacks.map((a) =>
        effectiveAttack(actor, a)
    );

    return attacks.reduce<BattleAttack>(
        (best, a) =>
            diceAverage(a.damageDice) + (a.damageBonus ?? 0) >
            diceAverage(best.damageDice) + (best.damageBonus ?? 0)
                ? a
                : best,
        attacks[0] ?? FISTS
    );
};

export function runBreakFree(input: {
    actor: BattleParticipant;
    participants: BattleParticipant[];
    targetId?: string;
    rng: () => number;
}): { participants: BattleParticipant[]; message: LogLine } {
    const { actor, participants, rng } = input;

    const held =
        findParticipant(participants, input.targetId ?? actor.basicInfo.id) ??
        actor;

    const effect = breakableEffect(held);

    const web = effect?.breakable;

    const params = { name: actor.basicInfo.name, target: held.basicInfo.name };

    if (!effect || !web) return { participants, message: textRef('battleActions.core.breakFreeMiss', { ...params, roll: 0, ac: 0 }) };

    const attack = bestAttack(actor);

    const d20 = rollDie(20, rng);

    const roll = d20 + attack.attackBonus;

    if (d20 === NAT_MISS || (d20 !== NAT_HIT && roll < web.ac))
        return {
            participants,
            message: textRef('battleActions.core.breakFreeMiss', {
                ...params,
                roll,
                ac: web.ac,
            }),
        };

    const rolled = rollDice(attack.damageDice, rng) + (attack.damageBonus ?? 0);

    const damage = web.immune?.includes(attack.damageType)
        ? 0
        : web.vulnerable?.includes(attack.damageType)
          ? rolled * 2
          : rolled;

    const hp = web.hp - damage;

    if (hp > 0)
        return {
            participants: replaceParticipant(
                participants,
                withActiveEffects(held, (list) =>
                    list.map((e) =>
                        e.id === effect.id
                            ? { ...e, breakable: { ...web, hp } }
                            : e
                    )
                )
            ),
            message: textRef('battleActions.core.breakFreeHit', {
                ...params,
                roll,
                ac: web.ac,
                damage,
                hp,
            }),
        };

    return {
        participants: replaceParticipant(
            participants,
            removeEffects(held, (e) => e.id === effect.id).participant
        ),
        message: textRef('battleActions.core.breakFreeBroken', {
            ...params,
            roll,
            ac: web.ac,
            damage,
        }),
    };
}
