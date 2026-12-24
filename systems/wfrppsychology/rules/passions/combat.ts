import { AttackType } from '@/lib/constants/battle';
import { withAttacksLeft } from '@/lib/utils/battle/attack/attacks-left';
import { attackKindOf, BattleRuleError } from '@/lib/utils/battle/kit';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { EXPLODE_SAFETY_CAP, explodeRolls, rollDie } from '@/lib/utils/common/dice';
import type {
    ActionAssertCtx,
    MitigateCtx,
    MoveEndCtx,
    ResolveAttackCtx,
    TurnStateReset,
} from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState } from '@/systems/wfrp/rules/state';
import {
    groupLabel,
    inGroup,
} from '@/systems/wfrp/rules/traits/creature-group';
import {
    FRENZY_DAMAGE_BONUS,
    frenzyMoveAllowed,
    hasFury,
    isFrenzied,
    nearestFoes,
} from '@/systems/wfrp/rules/traits/frenzy';
import {
    compelTargets,
    hatredSl,
} from '@/systems/wfrp/rules/traits/passions/table';

const FURY_DIE = 10;

/** Frenzy allows only melee attacks on a nearest foe (p184) */
function assertFrenzy(ctx: ActionAssertCtx): void {
    if (ctx.kind === 'cast')
        throw ruleErrorOf('action_rejected', WFRP_ERRORS.FRENZY_NO_CAST);

    if (attackKindOf(ctx.attack.type) !== AttackType.MELEE)
        throw ruleErrorOf('action_rejected', WFRP_ERRORS.FRENZY_MELEE_ONLY);

    const nearest = nearestFoes(ctx.participants, ctx.actor, ctx.map);

    if (
        nearest.length > 0 &&
        !ctx.targets.every((t) =>
            nearest.some((n) => n.basicInfo.id === t.basicInfo.id)
        )
    )
        throw ruleErrorOf('invalid_target', WFRP_ERRORS.FRENZY_NEAREST_FOE);
}

/** A failed Hatred test forces attacks onto the hated group (p184) */
export function assertPassions(ctx: ActionAssertCtx): void {
    const { actor } = ctx;

    if (isFrenzied(actor)) return assertFrenzy(ctx);

    if (ctx.kind === 'cast') return;

    for (const { group, kind } of Object.values(
        wfrpState(actor).compelled ?? {}
    )) {
        if (
            kind !== 'animosity' &&
            compelTargets(ctx.participants, actor, group).length > 0 &&
            !ctx.targets.every((t) => inGroup(t, group))
        )
            throw ruleErrorOf('invalid_target', {
                message: WFRP_ERRORS.HATRED_COMPELLED,
                params: { group: groupLabel(group) },
            });
    }
}

/** A Frenzied fighter only closes in on its nearest foe (p184) */
export function assertFrenzyMove(ctx: MoveEndCtx): void {
    if (
        editionOf(ctx.rules).psychologyModel === 'extended' &&
        isFrenzied(ctx.mover) &&
        !frenzyMoveAllowed(ctx.participants, ctx.mover, ctx.start, ctx.map)
    )
        throw new BattleRuleError(
            'action_rejected',
            WFRP_ERRORS.FRENZY_MOVE_TOWARD
        );
}

export const hatredAttackSl = (ctx: ResolveAttackCtx): number =>
    editionOf(ctx.rules).psychologyModel === 'extended'
        ? hatredSl(ctx.attacker, ctx.target)
        : 0;

export function frenzyDamage(ctx: MitigateCtx): { key: string; value: number } {
    const { attacker, rng } = ctx;

    const bonus = (value: number) => ({ key: 'frenzy', value });

    if (
        !isFrenzied(attacker) ||
        attackKindOf(ctx.attack.type) !== AttackType.MELEE
    )
        return bonus(0);

    if (!hasFury(attacker)) return bonus(FRENZY_DAMAGE_BONUS);

    if (wfrpState(attacker).meleeHit === true) return bonus(0);

    const first = rollDie(FURY_DIE, rng);

    return bonus(
        explodeRolls([first], FURY_DIE, EXPLODE_SAFETY_CAP, rng).reduce(
            (sum, r) => sum + r,
            first
        )
    );
}

export const wfrpFrenzyReset: TurnStateReset = (p, scope) =>
    scope === 'turn' && isFrenzied(p) && !hasFury(p) ? withAttacksLeft(p, 1) : p;
