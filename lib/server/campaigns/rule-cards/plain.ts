import 'server-only';
import type { Translator } from '@/lib/i18n/translate/translator';
import { describeEffects } from '@/lib/server/campaigns/rule-text';
import type { Effect } from '@/lib/utils/abilities/schema/effects/effects';
import { hasCheck } from '@/lib/utils/abilities/schema/effects/nested-effects';
import {
    abilityRegistryOf,
    joinSegments,
    nameConditions,
    nameScales,
    type Segment,
} from '@/lib/utils/abilities/segments';
import { summarizeAbility } from '@/lib/utils/abilities/summarize-ability';
import { storedCustomConditions } from '@/lib/utils/rules/custom-conditions';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { RuleCard } from '@/types/rule-book';

/** Formula signs, brackets, variables and `NOT` of the internal notation */
const NOTATION = /[≥≤{}(_]|floor|НЕ(?!\p{L})|\bNOT\b/u;

export const isPlain = (text: string) => !NOTATION.test(text);

export const nonEmpty = <T>(list: T[]): T[] | undefined =>
    list.length ? list : undefined;

/** The effects in words, or `undefined` when only the internal notation can tell them */
export function plainEffects(
    t: Translator,
    effects: readonly Effect[],
    rules: Ruleset
): string | undefined {
    const text = describeEffects(t, effects, rules);

    return text && isPlain(text) ? text : undefined;
}

function segmentsText(
    t: Translator,
    parts: readonly Segment[],
    rules: Ruleset
): string {
    const named = nameConditions(
        nameScales(parts, rules.scales.list),
        storedCustomConditions(rules)
    );

    return joinSegments(abilityRegistryOf(t), [...named], '; ');
}

const TOLD_BY_WHEN = new Set(['event', 'role', 'phase', 'on']);

/** A filter the plain sentence of the event does not tell of */
const isNarrowed = (trigger: object) =>
    Object.entries(trigger).some(
        ([key, value]) =>
            !TOLD_BY_WHEN.has(key) && value !== 'any' && value !== 'self'
    );

function whenOf(t: Translator, { ability }: CustomMechanic, rules: Ruleset) {
    const { trigger, condition, save } = ability;

    const event = t(`ruleBook.plain.when.${trigger.event}`, {
        role: 'role' in trigger ? trigger.role : 'none',
        on: 'on' in trigger ? trigger.on : 'none',
    });

    const narrowed = isNarrowed(trigger);

    if (!condition && !save && !narrowed) return `${event}.`;

    const text = narrowed
        ? ''
        : segmentsText(t, summarizeAbility(ability).if, rules);

    return text && isPlain(text)
        ? t('ruleBook.plain.if', { event, condition: text })
        : t('ruleBook.plain.sometimes', { event });
}

function limitsOf(t: Translator, { ability }: CustomMechanic, rules: Ruleset) {
    const { limits } = summarizeAbility(ability);

    if (!limits.length) return [];

    const text = segmentsText(t, limits, rules);

    return [
        isPlain(text)
            ? t('ruleBook.plain.limits', { limits: text })
            : t('ruleBook.plain.limited'),
    ];
}

/** A card of a mechanic nobody has written a text for */
export function plainMechanic(
    t: Translator,
    m: CustomMechanic,
    rules: Ruleset
): Pick<RuleCard, 'gist' | 'when' | 'steps'> {
    const { effects, rolls } = m.ability;

    const effect = plainEffects(t, effects as Effect[], rules);

    const happens = effect
        ? t('ruleBook.plain.happens', { effect })
        : t('ruleBook.plain.special');

    return {
        gist: m.playerNote || happens,
        when: whenOf(t, m, rules),
        steps: nonEmpty([
            ...(m.playerNote ? [happens] : []),
            ...(hasCheck(effects)
                ? [`${t(`ruleBook.rolls.${rolls ?? 'player'}`)}.`]
                : []),
            ...limitsOf(t, m, rules),
        ]),
    };
}
