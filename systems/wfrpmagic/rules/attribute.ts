import { applyDisarmMarker, DISARM_CONDITION } from '../combat/disarm-marker';
import { applyWfrpConditionTo } from '../conditions/apply';
import {
    isWfrpConditionKey,
    type WfrpConditionKey,
} from '../conditions/catalog';
import { withConditionRule } from '../conditions/condition-rules';
import { conditionLevel } from '../conditions/levels';
import { editionOf } from '../edition';
import { wfrpResistTest } from '../percentile/resist-test';
import type { WfrpConditionRule } from '../spell-state';
import { applyWfrpArmourWear } from './armour-wear';
import { entryReaches } from './attribute-tags';
import { applyWfrpBackfire } from './backfire';
import { applyWfrpBodyEffects } from './body-effects';
import { applyWfrpCleanse } from './cleanse';
import { applyWfrpSlay } from './slay';
import {
    applyVariantSuffocate,
    castVariantOf,
    variantAttributes,
    withVariantExtras,
} from './variant';

import {
    type AttributeEntry,
    attributesOf,
    castFormulaContext,
    dynamicTextRef,
    freezeCastValues,
    replaceParticipant,
    roundsValue,
    type Ruleset,
    type SpellMagic,
} from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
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

const MAX_CAST_LEVELS = 6;

/** A cast formula is frozen with the cast's SL and clamped to 1..6 */
function levelsOf(
    levels: AttributeEntry['levels'],
    caster: BattleParticipant | undefined,
    sl = 0
): number {
    if (levels === undefined) return 1;

    if (typeof levels === 'number') return levels;

    if (!caster) return 1;

    const n = Number(freezeCastValues<unknown>(levels, castFormulaContext(caster, sl)));

    return clamp(n, 1, MAX_CAST_LEVELS);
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
    const castEffects = withVariantExtras(cast?.effects);

    const entries = [
        ...attributesOf(magic),
        ...variantAttributes(castVariantOf(cast?.effects)),
    ].filter(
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
            : levelsOf(entry.levels, caster, cast?.sl);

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

            if (!target || !entryReaches(entry, target)) continue;

            if (resists(entry.resist, target, participants, messages, cast, caster, rules))
                continue;

            const swap = entry.ifState;

            const swapped =
                !!swap &&
                conditionLevel(target, swap.condition as WfrpConditionKey) > 0;

            const applyKey = swap && swapped ? (swap.swap as WfrpConditionKey) : key;

            const applied = applyWfrpConditionTo(target, {
                rng: cast?.rng,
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

    for (const entry of attributesOf(magic).filter(
        (e) => e.condition === DISARM_CONDITION
    ))
        for (const id of targetIds) {
            const target = participants.find((p) => p.basicInfo.id === id);

            if (
                !target ||
                !entryReaches(entry, target) ||
                resists(entry.resist, target, participants, messages, cast, caster, rules)
            )
                continue;

            participants = replaceParticipant(
                participants,
                applyDisarmMarker(target, round, messages)
            );
        }

    const slain = applyWfrpSlay(
        participants,
        castEffects,
        targetIds,
        rules
    );

    participants = slain.participants;
    messages.push(...slain.messages);

    let itemsSpent = 0;

    for (const e of castEffects) {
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
        itemsSpent += r.removed;
        messages.push(...r.messages);
    }

    for (const e of castEffects) {
        const parsed = WfrpArmourWearSchema.safeParse(e);

        if (!parsed.success) continue;

        const r = applyWfrpArmourWear(participants, parsed.data, {
            targetIds,
            rng: cast?.rng,
        });

        participants = r.participants;
        messages.push(...r.messages);
    }

    const smoked = applyVariantSuffocate(participants, castEffects, {
        casterId: cast?.casterId,
        targetIds,
        round,
    });

    participants = smoked.participants;
    messages.push(...smoked.messages);

    const backfired = applyWfrpBackfire(participants, castEffects, {
        casterId: cast?.casterId,
        sl: cast?.sl ?? 0,
        round,
        rules,
        rng: cast?.rng,
    });

    participants = backfired.participants;
    messages.push(...backfired.messages);

    const body = applyWfrpBodyEffects(participants, castEffects, {
        casterId: cast?.casterId,
        targetIds,
        woundedIds: cast?.woundedIds,
        itemsSpent,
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
