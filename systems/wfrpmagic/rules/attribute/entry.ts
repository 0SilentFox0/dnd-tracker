import {
    type AttributeEntry,
    castFormulaContext,
    dynamicTextRef,
    freezeCastValues,
    replaceParticipant,
    roundsValue,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    applyDisarmMarker,
    applyWfrpConditionTo,
    conditionLevel,
    editionOf,
    type WfrpConditionKey,
    type WfrpConditionRule,
    wfrpResistTest,
    withConditionRule,
} from '@/systems/wfrp/rules/public';
import { entryReaches } from '@/systems/wfrpmagic/rules/attribute/tags';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface AttributeCast {
    sl?: number;
    casterId?: string;
    rng?: Rng;
    effects?: readonly { kind: string }[];
    woundedIds?: readonly string[];
    map?: BattleMapConfig | null;
}

export interface AttributeRun {
    targetIds: readonly string[];
    round: number;
    caster?: BattleParticipant;
    rules?: Ruleset;
    cast?: AttributeCast;
}

const MAX_CAST_LEVELS = 6;

/** A `wounded` resist only tests targets the cast hurt; the rest keep out of the entry */
function resists(
    resist: AttributeEntry['resist'],
    target: BattleParticipant,
    participants: BattleParticipant[],
    messages: LogLine[],
    { caster, rules, cast }: AttributeRun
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

/** A cast formula is frozen with the cast's SL and clamped to 1..6 */
function levelsOf(
    { levels, perSl }: AttributeEntry,
    { caster, cast }: AttributeRun
): number {
    const sl = cast?.sl ?? 0;

    if (perSl) return Math.max(1, Math.floor(sl / perSl));

    if (levels === undefined) return 1;

    if (typeof levels === 'number') return levels;

    if (!caster) return 1;

    const n = Number(
        freezeCastValues<unknown>(levels, castFormulaContext(caster, sl))
    );

    return clamp(n, 1, MAX_CAST_LEVELS);
}

/** Values rolled once for all targets, in this order: rounds, strength, rounds of the follow-up */
function rolledValues(entry: AttributeEntry, { caster, cast }: AttributeRun) {
    const roll = (value: AttributeEntry['rounds']) =>
        value === undefined ? undefined : roundsValue(value, caster, cast?.rng);

    const rounds = roll(entry.rounds);

    const strength = roll(entry.strength);

    const thenRounds = roll(entry.then?.rounds);

    return { rounds, strength, thenRounds };
}

const ruleOf = (
    { endTest, lock, roundTest, moveTest, then }: AttributeEntry,
    { rounds, thenRounds }: ReturnType<typeof rolledValues>,
    round: number
): WfrpConditionRule => ({
    ...(endTest && { endTest }),
    ...(lock && { lock: true as const }),
    ...(roundTest && { roundTest }),
    ...(moveTest && { moveTest }),
    ...(then && {
        then: {
            condition: then.condition,
            ...(then.levels && { levels: then.levels }),
            ...(thenRounds !== undefined && { rounds: thenRounds }),
        },
        ...(rounds !== undefined && { untilRound: round + rounds }),
    }),
});

/** A target that already has `ifState.condition` gets `ifState.swap` instead */
function applyKeyOf(entry: AttributeEntry, target: BattleParticipant) {
    const swap = entry.ifState;

    const swapped =
        !!swap && conditionLevel(target, swap.condition as WfrpConditionKey) > 0;

    return {
        swapped,
        key: (swap && swapped
            ? swap.swap
            : entry.condition) as WfrpConditionKey,
    };
}

export function applyAttributeEntry(
    ps: BattleParticipant[],
    entry: AttributeEntry,
    run: AttributeRun
): SystemConditionResult {
    const { targetIds, round, rules, cast } = run;

    let participants = ps;

    const messages: LogLine[] = [];

    const levels = levelsOf(entry, run);

    const rolled = rolledValues(entry, run);

    const { rounds, strength } = rolled;

    const rule = ruleOf(entry, rolled, round);

    for (const id of targetIds) {
        const target = participants.find((p) => p.basicInfo.id === id);

        if (!target || !entryReaches(entry, target)) continue;

        if (resists(entry.resist, target, participants, messages, run))
            continue;

        const { key, swapped } = applyKeyOf(entry, target);

        const applied = applyWfrpConditionTo(target, {
            rng: cast?.rng,
            key,
            levels,
            round,
            ...(rounds !== undefined && { rounds }),
            ...(strength !== undefined && key === 'entangled' && { strength }),
            ...(swapped && key === 'unconscious' && { asleep: true as const }),
            ...(entry.breakOnDamage &&
                (swapped || !entry.ifState) && { breakOnDamage: true as const }),
            sourceName: dynamicTextRef(`battleWfrp.conditions.${key}.label`),
            ...(rules && { edition: editionOf(rules) }),
        });

        messages.push(...applied.messages);

        participants = replaceParticipant(
            participants,
            conditionLevel(applied.participant, key) > 0
                ? withConditionRule(
                      applied.participant,
                      key,
                      Object.keys(rule).length > 0 ? rule : undefined
                  )
                : applied.participant
        );
    }

    return { participants, messages };
}

export function applyDisarmEntry(
    ps: BattleParticipant[],
    entry: AttributeEntry,
    run: AttributeRun
): SystemConditionResult {
    let participants = ps;

    const messages: LogLine[] = [];

    for (const id of run.targetIds) {
        const target = participants.find((p) => p.basicInfo.id === id);

        if (
            !target ||
            !entryReaches(entry, target) ||
            resists(entry.resist, target, participants, messages, run)
        )
            continue;

        participants = replaceParticipant(
            participants,
            applyDisarmMarker(target, run.round, messages)
        );
    }

    return { participants, messages };
}
