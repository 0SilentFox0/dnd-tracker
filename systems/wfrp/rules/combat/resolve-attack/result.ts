import { textRef } from '@/lib/utils/battle/kit';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { applyWfrpCrit } from '@/systems/wfrp/rules/combat/crit/effect';
import { fateLeftOf } from '@/systems/wfrp/rules/combat/crit/fate';
import {
    type CritResult,
    rollCrit,
} from '@/systems/wfrp/rules/combat/crit/table';
import {
    asLocation,
    hitLocation,
    sideOf,
} from '@/systems/wfrp/rules/combat/damage/location';
import { percentileLines } from '@/systems/wfrp/rules/combat/log';
import {
    hasMomentum,
    heldBy,
    loseMomentum,
    momentumBlocked,
    settle,
    withMomentum,
} from '@/systems/wfrp/rules/combat/momentum';
import { weaponRefsOf } from '@/systems/wfrp/rules/combat/weapons/refs';
import { type WeaponUse } from '@/systems/wfrp/rules/combat/weapons/use';
import { type EditionProfile } from '@/systems/wfrp/rules/edition';
import { type PercentileTestResult } from '@/systems/wfrp/rules/percentile';
import type { PercentileAttackDetails } from '@/systems/wfrp/rules/percentile/details';
import { spentFate } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import {
    ACTION_SLOT,
    SCENE_SLOT,
} from '@/systems/wfrp/rules/slots';
import { wfrpSceneSlot, withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const sidesOf = (ctx: ResolveAttackCtx) => ({
    attacker: ctx.attacker.basicInfo.side,
    target: ctx.target.basicInfo.side,
});

export const heldOf = (ctx: ResolveAttackCtx) => {
    const m = SCENE_SLOT.read(ctx.sceneState) ?? {};

    const sides = sidesOf(ctx);

    return {
        m,
        sides,
        attacker: heldBy(m, sides.attacker),
        defender: heldBy(m, sides.target),
    };
};

export type MomentumOutcome = {
    spent: boolean;
    gainedBy: 'attacker' | 'defender' | null;
};

// Personal Momentum: the winner of an opposed melee test gains it, the loser of a melee test loses it (p168).
function personalMomentum(
    ctx: ResolveAttackCtx,
    gainedBy: MomentumOutcome['gainedBy'],
    parried: boolean
): Pick<ResolvedAttack, 'attackerUpdate' | 'targetUpdate'> & {
    gained: boolean;
} {
    const attackerWon = gainedBy === 'attacker';

    return {
        gained:
            attackerWon &&
            !hasMomentum(ctx.attacker) &&
            !momentumBlocked(ctx.attacker, ctx.rules),
        attackerUpdate: (p) =>
            attackerWon ? withMomentum(p, true, ctx.rules) : loseMomentum(p),
        ...(parried && {
            targetUpdate: (p: BattleParticipant) =>
                attackerWon ? loseMomentum(p) : withMomentum(p, true, ctx.rules),
        }),
    };
}

export function withCounterCrit(
    r: ResolvedAttack,
    crit: CritResult,
    edition: Pick<EditionProfile, 'woundModel' | 'conditionModel'>,
    name: string,
    ctx?: Pick<ResolveAttackCtx, 'rng' | 'rules'>
): ResolvedAttack {
    return {
        ...r,
        attackerUpdate: (p) =>
            applyWfrpCrit(
                r.attackerUpdate?.(p) ?? p,
                crit,
                0,
                edition,
                ctx && { rng: ctx.rng, rules: ctx.rules }
            ).participant,
        lines: [
            ...r.lines,
            textRef('battleWfrp.log.counterCrit', { name, text: crit.text }),
        ],
    };
}

export function toResult(
    ctx: ResolveAttackCtx,
    details: PercentileAttackDetails,
    isHit: boolean,
    momentum: MomentumOutcome,
    personal?: { parried: boolean },
    impaled = false
): ResolvedAttack {
    const { m, sides } = heldOf(ctx);

    const side = personal ? undefined : settle(m, sides, momentum);

    const own = personal
        ? personalMomentum(ctx, momentum.gainedBy, personal.parried)
        : undefined;

    const gained = side?.gained ?? own?.gained ?? false;

    return {
        isHit,
        ...(side && { scene: wfrpSceneSlot(side.next, ctx.sceneState) }),
        ...(own?.attackerUpdate && { attackerUpdate: own.attackerUpdate }),
        ...(own?.targetUpdate && { targetUpdate: own.targetUpdate }),
        defenseValue: details.defender?.target ?? 0,
        lines: [
            ...percentileLines(details, isHit, ctx.target.basicInfo.name),
            ...(gained ? [textRef('battleLog.percentile.momentum')] : []),
        ],
        attackRoll: {
            isHit,
            isCritical: (details.doubles || impaled) && isHit,
            isCriticalFail: false,
            totalAttackValue: details.roll,
            attackBonus: 0,
            advantageUsed: false,
            chosenD20: details.roll,
            system: ACTION_SLOT.write({ attack: details }),
            margin: details.netSl,
            location: details.location,
        },
    };
}

// How Did That Miss (p133): the defender's Fate cancels a hit with every consequence, incl. Momentum and the counter-crit.
export function negateByFate(
    ctx: ResolveAttackCtx,
    r: ResolvedAttack,
    edition: Pick<EditionProfile, 'fortunePools'>
): ResolvedAttack {
    const { target, attacker } = ctx;

    if (
        edition.fortunePools !== 'split' ||
        !r.isHit ||
        fateLeftOf(target) < 1 ||
        !ctx.crit?.negate?.({
            holder: target,
            actorId: attacker.basicInfo.id,
            cost: 'battleWfrp.ui.fateReaction.spend',
        })
    )
        return r;

    const attack = ACTION_SLOT.read(r.attackRoll.system)?.attack;

    const { attackerUpdate: _a, scene: _s, ...rest } = r;

    return {
        ...rest,
        isHit: false,
        lines: [
            ...r.lines,
            textRef('battleWfrp.log.fateHowDidThatMiss', {
                name: target.basicInfo.name,
                attacker: attacker.basicInfo.name,
            }),
        ],
        targetUpdate: (p) => withWfrpState(p, spentFate(p)),
        attackRoll: {
            ...r.attackRoll,
            isHit: false,
            isCritical: false,
            ...(attack && {
                system: ACTION_SLOT.write(
                    { attack: { ...attack, negated: true } },
                    r.attackRoll.system
                ),
            }),
        },
    };
}

export const detailsOf = (
    t: PercentileTestResult,
    netSl: number,
    extra: Partial<PercentileAttackDetails> = {},
    split = false,
    fumbles = true
): PercentileAttackDetails => ({
    roll: t.roll,
    target: t.target,
    sl: t.sl,
    netSl,
    location: hitLocation(t.rawRoll, split),
    doubles: t.doubles,
    ...(fumbles && t.outcome === 'fumble' && { fumble: true as const }),
    ...extra,
});

export const counterCritOf = (
    spot: string,
    rules: ResolveAttackCtx['rules'],
    rng: Parameters<typeof rollCrit>[2]
) => rollCrit(asLocation(spot), rules, rng, { side: sideOf(spot) });

export const refsOf = (
    wielder: BattleParticipant,
    attack: BattleAttack,
    use?: WeaponUse
) => use?.refs ?? weaponRefsOf(wielder, attack);
