import { applyWfrpConditionTo } from '../conditions/apply';
import {
    isWfrpConditionKey,
    type WfrpConditionKey,
} from '../conditions/catalog';
import { editionOf } from '../edition';
import { applyWfrpCleanse } from './cleanse';

import {
    attributesOf,
    dynamicTextRef,
    replaceParticipant,
    roundsValue,
    type Ruleset,
    type SpellMagic,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import { WfrpCleanseSchema } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function wfrpLoreAttribute(
    ps: BattleParticipant[],
    targetIds: string[],
    magic: SpellMagic,
    round: number,
    rules?: Ruleset,
    cast?: {
        sl?: number;
        casterId?: string;
        rng?: Rng;
        effects?: readonly { kind: string }[];
        woundedIds?: readonly string[];
    }
): SystemConditionResult {
    const entries = attributesOf(magic).filter((e) =>
        isWfrpConditionKey(e.condition)
    );

    let participants = ps;

    const messages: LogLine[] = [];

    const caster = ps.find((p) => p.basicInfo.id === cast?.casterId);

    for (const entry of entries) {
        const key = entry.condition as WfrpConditionKey;

        const levels = entry.perSl
            ? Math.max(1, Math.floor((cast?.sl ?? 0) / entry.perSl))
            : (entry.levels ?? 1);

        const rounds =
            entry.rounds === undefined
                ? undefined
                : roundsValue(entry.rounds, caster, cast?.rng);

        for (const id of targetIds) {
            const target = participants.find((p) => p.basicInfo.id === id);

            if (!target) continue;

            const applied = applyWfrpConditionTo(target, {
                key,
                levels,
                round,
                ...(rounds !== undefined && { rounds }),
                sourceName: dynamicTextRef(
                    `battleWfrp.conditions.${key}.label`
                ),
                ...(rules && { edition: editionOf(rules) }),
            });

            participants = replaceParticipant(
                participants,
                applied.participant
            );

            messages.push(...applied.messages);
        }
    }

    for (const e of cast?.effects ?? []) {
        const parsed = WfrpCleanseSchema.safeParse(e);

        if (!parsed.success) continue;

        const r = applyWfrpCleanse(participants, parsed.data, {
            casterId: cast?.casterId,
            targetIds,
            sl: cast?.sl ?? 0,
        });

        participants = r.participants;
        messages.push(...r.messages);
    }

    return { participants, messages };
}
