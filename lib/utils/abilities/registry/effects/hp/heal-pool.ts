import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import {
    findParticipant,
    isActive,
    isDying,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    eventDamage,
    eventSpellRoll,
} from '@/lib/utils/abilities/engine/core/run/events';
import type { EffectApplyInput } from '@/lib/utils/abilities/registry/effects/types';
import type { Effect } from '@/lib/utils/abilities/schema';
import type { BattleParticipant } from '@/types/battle';

export interface PoolTarget {
    id: string;
    room: number;
}

/** Equal shares; whatever a nearly-full target cannot take is redistributed to the others. */
export function splitHealPool(
    amount: number,
    targets: PoolTarget[]
): Map<string, number> {
    const given = new Map(targets.map((t) => [t.id, 0]));

    let left = Math.max(0, Math.floor(amount));

    let open = targets.filter((t) => t.room > 0);

    while (left > 0 && open.length) {
        const share = Math.floor(left / open.length);

        if (share === 0) {
            for (const t of open.slice(0, left))
                given.set(t.id, (given.get(t.id) ?? 0) + 1);

            break;
        }

        for (const t of open) {
            const take = Math.min(share, t.room - (given.get(t.id) ?? 0));

            given.set(t.id, (given.get(t.id) ?? 0) + take);
            left -= take;
        }

        open = open.filter((t) => (given.get(t.id) ?? 0) < t.room);
    }

    return given;
}

/** The dead only by a reviving effect, the dying by any */
export const canBeHealed = (
    t: BattleParticipant,
    { revive }: Pick<Extract<Effect, { kind: 'heal' }>, 'revive'>
): boolean => isActive(t) || !!revive || isDying(t);

export function healPoolShares(
    input: EffectApplyInput<Extract<Effect, { kind: 'heal' }>>,
    owner: BattleParticipant
): Map<string, number> {
    const { ctx, effect } = input;

    const targets = input.targetIds.flatMap((id) => {
        const t = findParticipant(input.participants, id);

        return t &&
            canBeHealed(t, effect) &&
            !healFlagsOf(input.participants, id).blocked
            ? [
                  {
                      id,
                      room:
                          t.combatStats.maxHp -
                          Math.max(0, t.combatStats.currentHp),
                  },
              ]
            : [];
    });

    const first = findParticipant(input.participants, targets[0]?.id ?? '');

    if (!first) return new Map();

    const total = resolveAmount(effect.amount, {
        owner,
        target: first,
        eventDamage: eventDamage(input.event),
        spellRoll: eventSpellRoll(input.event),
        rng: ctx.rng,
        participants: input.participants,
        rules: ctx.rules,
    });

    return splitHealPool(total, targets);
}
