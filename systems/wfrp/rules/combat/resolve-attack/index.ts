import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { resolveAttackCore } from '@/systems/wfrp/rules/combat/resolve-attack/core';
import { withAimSpent } from '@/systems/wfrp/rules/combat/resolve-attack/steps/aim';
import {
    breathOf,
    withBreathRoll,
} from '@/systems/wfrp/rules/combat/resolve-attack/steps/breath';
import { withFumble } from '@/systems/wfrp/rules/combat/resolve-attack/steps/fumble';
import { withMeleeLedger } from '@/systems/wfrp/rules/combat/resolve-attack/steps/melee-ledger';
import {
    modLines,
    surroundedNote,
} from '@/systems/wfrp/rules/combat/resolve-attack/steps/notes';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { withWfrpState } from '@/systems/wfrp/rules/state';

export {
    parryTargetOf,
    wfrpAbortedRoll,
    wfrpAttackTarget,
} from '@/systems/wfrp/rules/combat/resolve-attack/targets';

export function resolveWfrpAttack(ctx: ResolveAttackCtx): ResolvedAttack {
    const core = breathOf(ctx)
        ? withBreathRoll(ctx, resolveAttackCore)
        : resolveAttackCore(ctx);

    const resolved = withMeleeLedger(
        ctx,
        withAimSpent(
            ctx,
            withFumble(ctx, {
                ...core,
                lines: [
                    ...core.lines,
                    ...modLines(core),
                    ...surroundedNote(ctx),
                ],
            })
        )
    );

    const hand = ATTACK_SLOT.read(ctx.attack.system)?.hand;

    if (!hand || editionOf(ctx.rules).momentumModel !== 'participant')
        return resolved;

    return {
        ...resolved,
        attackerUpdate: (p) =>
            withWfrpState(resolved.attackerUpdate?.(p) ?? p, {
                lastHand: hand,
            }),
    };
}
