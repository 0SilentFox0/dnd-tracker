import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { savesOf } from '@/lib/utils/battle/saves/access';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

interface SourceSaveCtx {
    round: number;
    rng: Rng;
    rules: Ruleset;
}

/** Rolls the end-saves of effects `sourceId` applied (`saveEnds.when: 'sourceTurnStart'`) as that creature's turn begins. */
export function rollSourceSaveEnds(
    order: BattleParticipant[],
    sourceId: string,
    { round, rng, rules }: SourceSaveCtx
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const rollEffectEnds = savesOf(rules).rollEffectEnds;

    let participants = order;

    const messages: LogLine[] = [];

    if (!rollEffectEnds) return { participants, messages };

    for (const holder of order) {
        if (holder.basicInfo.id === sourceId) continue;

        for (const e of holder.battleData.activeEffects) {
            if (
                e.saveEnds?.when !== 'sourceTurnStart' ||
                e.source?.participantId !== sourceId
            )
                continue;

            const current = findParticipant(participants, holder.basicInfo.id);

            if (!current) continue;

            const r = rollEffectEnds(
                current,
                e.id,
                participants,
                rules,
                rng,
                round
            );

            if (r.success === null) continue;

            participants = applyRollUses(
                updateParticipant(
                    participants,
                    holder.basicInfo.id,
                    () => r.participant
                ),
                r.uses,
                round
            );
            messages.push(...r.messages);
        }
    }

    return { participants, messages };
}
