import {
    applyAnsweredDamage,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import { rollDice } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import { loseWounds, WfrpBackfireSchema } from '@/systems/wfrp/rules/public';
import type { BattleParticipant } from '@/types/battle';

/** A chosen `wfrpBackfire` wounds the caster for its dice (+ SL), no Toughness or armour */
export function applyWfrpBackfire(
    ps: BattleParticipant[],
    effects: readonly { kind: string }[],
    ctx: {
        casterId?: string;
        sl: number;
        round: number;
        rules?: Ruleset;
        rng?: Rng;
    }
): SystemConditionResult {
    let participants = ps;

    const messages: SystemConditionResult['messages'] = [];

    for (const e of effects) {
        const parsed = WfrpBackfireSchema.safeParse(e);

        const caster = participants.find(
            (p) => p.basicInfo.id === ctx.casterId
        );

        if (!parsed.success || !caster || !ctx.rules || !ctx.rng) continue;

        const amount = Math.max(
            0,
            rollDice(parsed.data.damage, ctx.rng) +
                (parsed.data.plusSl ? Math.max(0, ctx.sl) : 0)
        );

        if (amount <= 0) continue;

        const r = loseWounds(participants, caster, amount, {
            rules: ctx.rules,
            rng: ctx.rng,
            round: ctx.round,
            applyDamage: applyAnsweredDamage,
        });

        participants = r.participants;
        messages.push(
            textRef('battleWfrp.log.backfire', {
                target: caster.basicInfo.name,
                amount,
            }),
            ...r.messages
        );
    }

    return { participants, messages };
}
