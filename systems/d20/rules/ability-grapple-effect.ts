import {
    BattleRuleError,
    findParticipant,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import { runGrapple } from '@/systems/d20/rules/actions/grapple';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

interface GrappleEffectInput {
    participants: BattleParticipant[];
    ownerId: string;
    targetIds: string[];
    ctx: {
        round: number;
        rng: () => number;
        map?: BattleMapConfig | null;
        rules: Ruleset;
    };
}

export function applyD20Grapple(input: GrappleEffectInput): {
    participants: BattleParticipant[];
    messages: LogLine[];
} {
    const { ownerId, ctx } = input;

    let participants = input.participants;

    const messages: LogLine[] = [];

    for (const targetId of input.targetIds) {
        const actor = findParticipant(participants, ownerId);

        if (!actor) break;

        try {
            const out = runGrapple({
                actor,
                participants,
                targetId,
                map: ctx.map ?? null,
                round: ctx.round,
                rules: ctx.rules,
                rng: ctx.rng,
            });

            participants = out.participants;
            messages.push(out.message);
        } catch (e) {
            if (!(e instanceof BattleRuleError)) throw e;
        }
    }

    return { participants, messages };
}
