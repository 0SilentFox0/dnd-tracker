import { FORMULA_KEYS } from './rename-scale';

import { variableNamesOf } from '@/lib/utils/abilities/engine/core/formula/variables';
import {
    effectKey,
    isEffectInComposition,
} from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import { hasCriticalBranch } from '@/lib/utils/abilities/schema/effects/nested-effects';
import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    conditionKeysOf,
    flattenEffects,
    isForeignCondition,
} from '@/lib/utils/content/condition-keys';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { EntryProblem, EntryWarning } from '@/types/rules-share';

/** Iterative: runs before anything recursive touches the value */
export function tooDeep(value: unknown, max: number): boolean {
    const stack: [unknown, number][] = [[value, 1]];

    while (stack.length > 0) {
        const [node, depth] = stack.pop() as [unknown, number];

        if (typeof node !== 'object' || node === null) continue;

        if (depth > max) return true;

        for (const child of Object.values(node)) stack.push([child, depth + 1]);
    }

    return false;
}

function dropped(input: unknown, parsed: unknown, at: string): string[] {
    const pathOf = (key: string) => (at ? `${at}.${key}` : key);

    const isArray = Array.isArray(input);

    if (
        isArray ? !Array.isArray(parsed) : !isRecord(input) || !isRecord(parsed)
    )
        return [];

    const out = parsed as Record<string, unknown>;

    return Object.entries(input as object).flatMap(([key, value]) => {
        if (Object.hasOwn(out, key) && out[key] !== undefined)
            return dropped(value, out[key], pathOf(key));

        return value === undefined ? [] : [pathOf(key)];
    });
}

/** Paths present in the input and absent from the parsed value */
export const droppedPaths = (input: unknown, parsed: unknown): string[] =>
    dropped(input, parsed, '');

const formulasOf = (node: unknown, inFormula = false): string[] => {
    if (typeof node === 'string') return inFormula ? [node] : [];

    if (typeof node !== 'object' || node === null) return [];

    return Object.entries(node).flatMap(([key, value]) =>
        formulasOf(value, inFormula || FORMULA_KEYS.has(key))
    );
};

const FUNCTIONS = ['floor', 'ceil', 'round', 'abs', 'max', 'min', 'Math'];

function unknownVariables(m: CustomMechanic, rules: Ruleset): string[] {
    const known = new Set([
        ...FUNCTIONS,
        // the spell level of a cast value
        'sl',
        ...variableNamesOf(composition(rules.system)),
    ]);

    const words = formulasOf(m.ability).flatMap(
        (f) => f.match(/\b[A-Za-z_]\w*\b/g) ?? []
    );

    // scale variables are references, checked against the scales; `d6` is a die
    return [...new Set(words)].filter(
        (w) => !known.has(w) && !w.startsWith('scale_') && !/^d\d+$/.test(w)
    );
}

/** Conditions an ability only reads or ends: the shared guard sees those it applies */
function readConditions(node: unknown): string[] {
    if (Array.isArray(node)) return node.flatMap(readConditions);

    if (!isRecord(node)) return [];

    const match = isRecord(node.match) ? node.match.condition : undefined;

    const named = [
        node.startCondition,
        node.linkedToCondition,
        match,
        node.type === 'targetHasCondition' ? node.condition : undefined,
        ...(node.kind === 'cleanse' && Array.isArray(node.conditions)
            ? node.conditions
            : []),
    ].filter((key): key is string => typeof key === 'string');

    return [...named, ...Object.values(node).flatMap(readConditions)];
}

/** Problems against a campaign: effects, conditions, variables */
export function compositionProblems(
    m: CustomMechanic,
    rules: Ruleset
): { problems: EntryProblem[]; warnings: EntryWarning[] } {
    const effects = flattenEffects(m.ability.effects);

    const active = composition(rules.system);

    // the owning modules, which is what the DM can switch on
    const modules = effects
        .filter(
            (e) => !isEffectInComposition(e, active, SYSTEM_EFFECT_OWNERSHIP)
        )
        .map((e) => {
            const flag = e.kind === 'flag' ? String(e.flag) : undefined;

            return (
                (flag
                    ? SYSTEM_EFFECT_OWNERSHIP.flags[flag]
                    : SYSTEM_EFFECT_OWNERSHIP.kinds[e.kind]) ?? effectKey(e)
            );
        });

    const standard = ruleSystemOf(rules).conditionSet.keys;

    const conditions = effects
        .flatMap(conditionKeysOf)
        .filter((key) => isForeignCondition(key, standard));

    const problems: EntryProblem[] = [];

    if (modules.length > 0)
        problems.push({ code: 'effectOutside', names: [...new Set(modules)] });

    if (conditions.length > 0)
        problems.push({
            code: 'conditionOutside',
            names: [...new Set(conditions)],
        });

    const variables = unknownVariables(m, rules);

    const unread = readConditions(m.ability).filter(
        (key) => isForeignCondition(key, standard) && !conditions.includes(key)
    );

    const warnings: EntryWarning[] = [];

    if (variables.length > 0)
        warnings.push({ code: 'unknownVariables', names: variables });

    if (unread.length > 0)
        warnings.push({
            code: 'conditionOutside',
            names: [...new Set(unread)],
        });

    if (
        hasCriticalBranch(m.ability.effects) &&
        !ruleSystemOf(rules).combat.degree
    )
        warnings.push({ code: 'critBranches' });

    return { problems, warnings };
}
