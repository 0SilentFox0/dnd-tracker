import { D20_MATH } from '../attack/roll';
import { selfOrAllyWith } from './self-or-ally';

import {
    activeEffectIds,
    consumeAttackEffects,
    critThresholdOf,
    effectiveAttack,
    findParticipant,
    forcedRollMode,
    removeEffects,
    replaceParticipant,
    rollModeReasonsOf,
    type Ruleset,
    textRef,
    withActiveEffects,
} from '@/lib/utils/battle/kit';
import { diceAverage, rollDice } from '@/lib/utils/common/dice';
import { rollD20WithMode } from '@/systems/_shared/rules/d20roll/roll-d20';
import type { ActiveEffect, BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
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

export const breakFreeTargets = (
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined
): BattleParticipant[] =>
    selfOrAllyWith(actor, participants, map, (p) => !!breakableEffect(p));

type Web = NonNullable<ActiveEffect['breakable']>;

const damageFactor = (web: Web, damageType: string): number =>
    web.immune?.includes(damageType)
        ? 0
        : web.vulnerable?.includes(damageType)
          ? 2
          : 1;

const bestAttack = (actor: BattleParticipant, web: Web): BattleAttack => {
    const worth = (a: BattleAttack) =>
        (diceAverage(a.damageDice) + (a.damageBonus ?? 0)) *
        damageFactor(web, a.damageType);

    const attacks = actor.battleData.attacks.map((a) =>
        effectiveAttack(actor, a)
    );

    return attacks.reduce<BattleAttack>(
        (best, a) => (worth(a) > worth(best) ? a : best),
        attacks[0] ?? FISTS
    );
};

function swingAtWeb(input: {
    actor: BattleParticipant;
    participants: BattleParticipant[];
    targetId?: string;
    rng: () => number;
    rules: Ruleset;
    map?: BattleMapConfig | null;
}): { participants: BattleParticipant[]; message: LogLine; hit: boolean } {
    const { actor, participants, rng } = input;

    const held =
        findParticipant(participants, input.targetId ?? actor.basicInfo.id) ??
        actor;

    const effect = breakableEffect(held);

    const web = effect?.breakable;

    const params = { name: actor.basicInfo.name, target: held.basicInfo.name };

    if (!effect || !web) return { participants, hit: false, message: textRef('battleActions.core.breakFreeMiss', { ...params, roll: 0, ac: 0 }) };

    const attack = bestAttack(actor, web);

    const { mode } = forcedRollMode(
        rollModeReasonsOf(D20_MATH, actor, attack, participants, {
            rules: input.rules,
            map: input.map,
        })
    );

    const d20 = rollD20WithMode(mode, rng).roll;

    const roll = d20 + attack.attackBonus;

    if (d20 === NAT_MISS || (d20 !== NAT_HIT && roll < web.ac))
        return {
            participants,
            hit: false,
            message: textRef('battleActions.core.breakFreeMiss', {
                ...params,
                roll,
                ac: web.ac,
            }),
        };

    const crit = d20 >= critThresholdOf(input.rules, participants, actor.basicInfo.id);

    const dice =
        rollDice(attack.damageDice, rng) +
        (crit ? rollDice(attack.damageDice, rng) : 0);

    const damage =
        (dice + (attack.damageBonus ?? 0)) * damageFactor(web, attack.damageType);

    const hp = web.hp - damage;

    if (hp > 0)
        return {
            hit: true,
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
        hit: true,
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

/** A swing at a web is an attack roll: what lasts one attack is spent on it */
export function runBreakFree(input: Parameters<typeof swingAtWeb>[0]): {
    participants: BattleParticipant[];
    message: LogLine;
} {
    const { participants, message, hit } = swingAtWeb(input);

    return {
        message,
        participants: consumeAttackEffects(participants, {
            attackerId: input.actor.basicInfo.id,
            targetId: '',
            hit,
            existedBefore: activeEffectIds(input.participants),
        }),
    };
}
