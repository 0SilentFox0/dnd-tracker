import { applyWfrpConditionTo } from '../conditions/apply';
import {
    isWfrpConditionKey,
    type WfrpConditionKey,
} from '../conditions/catalog';
import { conditionLevel } from '../conditions/levels';
import { editionOf } from '../edition';
import { applyWfrpArmourWear } from './armour-wear';
import { applyWfrpBodyEffects } from './body-effects';
import { applyWfrpCleanse } from './cleanse';
import { withConditionRule } from './condition-rules';
import { wfrpResistTest } from './resist-test';
import type { WfrpConditionRule } from './spell-state';

import {
    type AttributeEntry,
    attributesOf,
    dynamicTextRef,
    replaceParticipant,
    roundsValue,
    type Ruleset,
    type SpellMagic,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    WfrpArmourWearSchema,
    WfrpCleanseSchema,
} from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

/** A `wounded` resist only tests targets the cast hurt; the rest keep out of the entry */
function resists(
    resist: AttributeEntry['resist'],
    target: BattleParticipant,
    participants: BattleParticipant[],
    messages: LogLine[],
    cast: Parameters<typeof wfrpLoreAttribute>[5],
    caster: BattleParticipant | undefined,
    rules: Ruleset | undefined
): boolean {
    if (!resist) return false;

    if (
        resist.when === 'wounded' &&
        !cast?.woundedIds?.includes(target.basicInfo.id)
    )
        return true;

    if (!caster || !rules || !cast?.rng) return false;

    const r = wfrpResistTest({
        target,
        caster,
        participants,
        test: resist.test,
        difficulty: resist.difficulty,
        castSl: cast.sl ?? 0,
        rules,
        map: cast.map,
        rng: cast.rng,
    });

    messages.push(...r.lines);

    return r.passed;
}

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
        map?: BattleMapConfig | null;
    }
): SystemConditionResult {
    const entries = attributesOf(magic).filter(
        (e) =>
            isWfrpConditionKey(e.condition) &&
            (!e.ifState || isWfrpConditionKey(e.ifState.swap))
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

        const strength =
            entry.strength === undefined
                ? undefined
                : roundsValue(entry.strength, caster, cast?.rng);

        const thenRounds =
            entry.then?.rounds === undefined
                ? undefined
                : roundsValue(entry.then.rounds, caster, cast?.rng);

        const rule: WfrpConditionRule = {
            ...(entry.endTest && { endTest: entry.endTest }),
            ...(entry.lock && { lock: true as const }),
            ...(entry.roundTest && { roundTest: entry.roundTest }),
            ...(entry.moveTest && { moveTest: entry.moveTest }),
            ...(entry.then && {
                then: {
                    condition: entry.then.condition,
                    ...(entry.then.levels && { levels: entry.then.levels }),
                    ...(thenRounds !== undefined && { rounds: thenRounds }),
                },
                ...(rounds !== undefined && { untilRound: round + rounds }),
            }),
        };

        for (const id of targetIds) {
            const target = participants.find((p) => p.basicInfo.id === id);

            if (!target) continue;

            if (resists(entry.resist, target, participants, messages, cast, caster, rules))
                continue;

            const swap = entry.ifState;

            const swapped =
                !!swap &&
                conditionLevel(target, swap.condition as WfrpConditionKey) > 0;

            const applyKey = swap && swapped ? (swap.swap as WfrpConditionKey) : key;

            const applied = applyWfrpConditionTo(target, {
                key: applyKey,
                levels,
                round,
                ...(rounds !== undefined && { rounds }),
                ...(strength !== undefined && applyKey === 'entangled' && { strength }),
                ...(swapped && applyKey === 'unconscious' && { asleep: true as const }),
                ...(entry.breakOnDamage &&
                    (swapped || !entry.ifState) && { breakOnDamage: true as const }),
                sourceName: dynamicTextRef(
                    `battleWfrp.conditions.${applyKey}.label`
                ),
                ...(rules && { edition: editionOf(rules) }),
            });

            messages.push(...applied.messages);

            participants = replaceParticipant(
                participants,
                conditionLevel(applied.participant, applyKey) > 0
                    ? withConditionRule(
                          applied.participant,
                          applyKey,
                          Object.keys(rule).length > 0 ? rule : undefined
                      )
                    : applied.participant
            );
        }
    }

    for (const e of cast?.effects ?? []) {
        const parsed = WfrpCleanseSchema.safeParse(e);

        if (!parsed.success) continue;

        const r = applyWfrpCleanse(participants, parsed.data, {
            casterId: cast?.casterId,
            targetIds,
            sl: cast?.sl ?? 0,
            rules,
            rng: cast?.rng,
            round,
        });

        participants = r.participants;
        messages.push(...r.messages);
    }

    for (const e of cast?.effects ?? []) {
        const parsed = WfrpArmourWearSchema.safeParse(e);

        if (!parsed.success) continue;

        const r = applyWfrpArmourWear(participants, parsed.data, {
            targetIds,
            rng: cast?.rng,
        });

        participants = r.participants;
        messages.push(...r.messages);
    }

    const body = applyWfrpBodyEffects(participants, cast?.effects ?? [], {
        casterId: cast?.casterId,
        targetIds,
        woundedIds: cast?.woundedIds,
        sl: cast?.sl ?? 0,
        round,
        rules,
        rng: cast?.rng,
        map: cast?.map,
    });

    return {
        participants: body.participants,
        messages: [...messages, ...body.messages],
    };
}
