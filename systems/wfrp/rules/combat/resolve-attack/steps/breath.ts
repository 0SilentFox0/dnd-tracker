import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { ACTION_SLOT, ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

export function breathOf(ctx: ResolveAttackCtx) {
    return editionOf(ctx.rules).traitModel === 'canon'
        ? ATTACK_SLOT.read(ctx.attack.system)?.breath
        : undefined;
}

/** One attacker roll serves every target of a breath volley (p358) */
export function withBreathRoll(
    ctx: ResolveAttackCtx,
    core: (ctx: ResolveAttackCtx) => ResolvedAttack
): ResolvedAttack {
    const shared = wfrpState(ctx.attacker).breathRoll;

    const targetId = ctx.target.basicInfo.id;

    const attackId = ctx.attack.id ?? ctx.attack.name;

    const reuse =
        shared &&
        shared.attackId === attackId &&
        !shared.seen.includes(targetId)
            ? shared
            : undefined;

    const r = core(reuse ? { ...ctx, manualRoll: reuse.roll } : ctx);

    const roll =
        reuse?.roll ?? ACTION_SLOT.read(r.attackRoll.system)?.attack?.roll;

    if (roll === undefined) return r;

    return {
        ...r,
        attackerUpdate: (p) =>
            withWfrpState(r.attackerUpdate?.(p) ?? p, {
                breathRoll: {
                    attackId,
                    roll,
                    seen: [...(reuse?.seen ?? []), targetId],
                },
            }),
    };
}
