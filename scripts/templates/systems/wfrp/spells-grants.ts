import '@/lib/utils/rules/systems/registry';
import { FORMULA_VARIABLES } from '@/lib/utils/abilities/engine/core/flat';
import { isCastValue } from '@/lib/utils/abilities/schema/cast-value';
import { tryEvaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { expandDice } from '@/lib/utils/common/dice';
import { isRecord } from '@/lib/utils/common/is-record';
import {
    WfrpCleanseSchema,
    WfrpFortuneSchema,
} from '@/systems/wfrp/rules/ability-effects';
import { CHAR_STATS } from '@/systems/wfrp/rules/characteristics/char-stat-keys';

const FUNCTIONS = ['floor', 'ceil', 'round', 'max', 'min', 'abs'];

function castFormulaIssue(formula: string): string | null {
    const known = [...FORMULA_VARIABLES, 'sl'];

    const unknown = (formula.match(/[a-z_][a-z0-9_]*/gi) ?? []).find(
        (t) => !known.includes(t) && !FUNCTIONS.includes(t) && !/^d\d+$/.test(t)
    );

    if (unknown) return `{cast} formula uses unknown variable "${unknown}"`;

    const probe = Object.fromEntries(known.map((k) => [k, 1]));

    return tryEvaluateFormula(expandDice(formula, 'average'), probe) === null
        ? `{cast} formula "${formula}" does not evaluate`
        : null;
}

function walk(value: unknown, allowed: boolean, issues: string[]) {
    if (isCastValue(value)) {
        if (!allowed) issues.push('{cast} is allowed only inside a grantAbility');
        else {
            const issue = castFormulaIssue(value.cast);

            if (issue) issues.push(issue);
        }

        return;
    }

    if (Array.isArray(value))
        return value.forEach((v) => walk(v, allowed, issues));

    if (isRecord(value))
        for (const v of Object.values(value)) walk(v, allowed, issues);
}

/** `{cast}` is frozen only by a spell grant, so it is valid nowhere else; formulas must evaluate with the caster variables and `sl` */
export function castValueIssues(effects: unknown[]): string[] {
    const issues: string[] = [];

    for (const e of effects)
        walk(e, isRecord(e) && e.kind === 'grantAbility', issues);

    return [...new Set(issues)];
}

export type SupportEffect =
    | 'sense'
    | 'speed'
    | 'charm'
    | 'grant'
    | 'stat'
    | 'fortune'
    | 'cleanse'
    | 'summon'
    | 'choice';

export const UNTIMED_SUPPORTS: readonly SupportEffect[] = [
    'fortune',
    'summon',
    'choice',
    'cleanse',
];

export const CHAR_STAT_KEYS: readonly string[] = Object.values(CHAR_STATS);

/** A cleanse of the caster alone does not constrain who the spell targets (a drain heals the caster) */
export const isSelfCleanse = (e: Record<string, unknown>): boolean =>
    e.kind === 'wfrpCleanse' &&
    e.affects === 'self' &&
    WfrpCleanseSchema.safeParse(e).success;

/** Non-damage effects the wfrp engine honours: sense flag and speed modifier (timed, on self or an ally), charm (on an enemy) */
export function supportKindOf(e: Record<string, unknown>): SupportEffect | null {
    if (e.kind === 'flag' && e.flag === 'sense') return 'sense';

    if (
        e.kind === 'modifyStat' &&
        e.stat === 'speed' &&
        typeof e.flat === 'number' &&
        e.flat > 0
    )
        return 'speed';

    if (
        e.kind === 'modifyStat' &&
        typeof e.stat === 'string' &&
        (CHAR_STAT_KEYS.includes(e.stat) || e.stat === 'initiative') &&
        typeof e.flat === 'number' &&
        e.flat !== 0
    )
        return 'stat';

    if (e.kind === 'grantAbility') return 'grant';

    if (e.kind === 'wfrpFortune' && WfrpFortuneSchema.safeParse(e).success)
        return 'fortune';

    if (e.kind === 'wfrpCleanse' && WfrpCleanseSchema.safeParse(e).success)
        return 'cleanse';

    if (e.kind === 'summon') return 'summon';

    if (e.kind === 'chooseOne') return 'choice';

    return e.kind === 'charm' ? 'charm' : null;
}

