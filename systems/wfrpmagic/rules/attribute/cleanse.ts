import type { Ruleset } from '@/lib/utils/battle/kit';
import {
    dynamicTextRef,
    replaceParticipant,
    textRef,
    upsertLabeled,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    conditionLevel,
    conditionLocked,
    isWfrpConditionKey,
    reduceWfrpCondition,
    WFRP_CONDITION_KEYS,
    type WfrpConditionKey,
    type WfrpEffect,
    wfrpExt,
    WfrpTestModSchema,
} from '@/systems/wfrp/rules/public';
import { applyCasterCost } from '@/systems/wfrpmagic/rules/attribute/caster-cost';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type WfrpCleanseEffect = Extract<WfrpEffect, { kind: 'wfrpCleanse' }>;

function worstCondition(p: BattleParticipant): WfrpConditionKey | null {
    let worst: WfrpConditionKey | null = null;

    let top = 0;

    for (const key of WFRP_CONDITION_KEYS) {
        if (key === 'unconscious' || conditionLocked(p, key)) continue;

        const level = conditionLevel(p, key);

        if (level > top) {
            top = level;
            worst = key;
        }
    }

    return worst;
}

function reduceLogged(
    p: BattleParticipant,
    key: WfrpConditionKey,
    by: number | 'all',
    messages: LogLine[]
): BattleParticipant {
    if (conditionLocked(p, key)) return p;

    const before = conditionLevel(p, key);

    const { participant } = reduceWfrpCondition(p, key, by);

    const cut = before - conditionLevel(participant, key);

    if (cut > 0)
        messages.push(
            textRef('battleWfrp.log.cleansed', {
                target: p.basicInfo.name,
                condition: dynamicTextRef(`battleWfrp.conditions.${key}.label`),
                levels: cut,
            })
        );

    return participant;
}

function cleanseOne(
    p: BattleParticipant,
    effect: WfrpCleanseEffect,
    levels: number | 'all',
    messages: LogLine[],
    rules?: Ruleset
): BattleParticipant {
    const { conditions } = effect;

    if (conditions === 'psychology') {
        return (wfrpExt(rules).combat?.psychologyCleansed ?? []).reduce(
            (next, cleanse) => {
                const cleansed = cleanse(next);

                messages.push(...(cleansed?.messages ?? []));

                return cleansed?.participant ?? next;
            },
            reduceLogged(p, 'broken', levels, messages)
        );
    }

    if (conditions === 'any') {
        let next = p;

        for (let i = 0; i < (levels === 'all' ? 1 : levels); i++) {
            const key = worstCondition(next);

            if (!key) break;

            next = reduceLogged(
                next,
                key,
                levels === 'all' ? 'all' : 1,
                messages
            );
        }

        return next;
    }

    if (typeof conditions === 'string') return p;

    return conditions
        .filter(isWfrpConditionKey)
        .reduce((acc, key) => reduceLogged(acc, key, levels, messages), p);
}

const cleanBonus = (
    p: BattleParticipant,
    ifClean: NonNullable<WfrpCleanseEffect['ifClean']>,
    round: number
): BattleParticipant =>
    upsertLabeled(
        p,
        {
            timedKey: 'wfrp:cleanBonus',
            name: 'wfrp.cleanBonus',
            label: textRef('battleWfrp.log.cleanBonusLabel'),
            type: 'buff',
            rounds: ifClean.rounds,
            stackable: false,
            abilityEffects: [
                WfrpTestModSchema.parse({
                    kind: 'wfrpTestMod',
                    ...ifClean.testMod,
                }),
            ],
        },
        round
    );

/** Removes the effect's conditions from the caster or the cast's affected targets */
export function applyWfrpCleanse(
    ps: BattleParticipant[],
    effect: WfrpCleanseEffect,
    ctx: {
        casterId?: string;
        targetIds: readonly string[];
        sl: number;
        rules?: Ruleset;
        rng?: Rng;
        round?: number;
    }
): SystemConditionResult & { removed: number } {
    const ids =
        effect.affects === 'self'
            ? ctx.casterId
                ? [ctx.casterId]
                : []
            : ctx.targetIds;

    const levels =
        effect.levels === 'all'
            ? 'all'
            : effect.levels +
              (effect.perSl
                  ? Math.floor(Math.max(0, ctx.sl) / effect.perSl)
                  : 0);

    const messages: LogLine[] = [];

    let participants = ps;

    let removed = 0;

    for (const id of new Set(ids)) {
        const target = participants.find((p) => p.basicInfo.id === id);

        if (!target) continue;

        const next = cleanseOne(target, effect, levels, messages, ctx.rules);

        if (next === target) continue;

        const clean =
            effect.ifClean &&
            WFRP_CONDITION_KEYS.every((k) => conditionLevel(next, k) === 0);

        participants = replaceParticipant(
            participants,
            clean && effect.ifClean
                ? cleanBonus(next, effect.ifClean, ctx.round ?? 0)
                : next
        );

        if (clean)
            messages.push(
                textRef('battleWfrp.log.cleanBonus', {
                    target: target.basicInfo.name,
                })
            );

        const cut = WFRP_CONDITION_KEYS.reduce(
            (n, k) =>
                n +
                Math.max(
                    0,
                    conditionLevel(target, k) - conditionLevel(next, k)
                ),
            0
        );

        removed += cut;

        const paid = applyCasterCost(
            participants,
            ctx.casterId,
            effect.casterCost,
            cut,
            {
                ...ctx,
                round: ctx.round ?? 0,
            }
        );

        participants = paid.participants;
        messages.push(...paid.messages);
    }

    return { participants, messages, removed };
}
