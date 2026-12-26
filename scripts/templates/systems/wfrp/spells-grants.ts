import '@/lib/utils/rules/systems/registry';
import { FORMULA_VARIABLES } from '@/lib/utils/abilities/engine/core/formula/flat';
import { isCastValue } from '@/lib/utils/abilities/schema/cast-value';
import { tryEvaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { expandDice } from '@/lib/utils/common/dice';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { GrantSpellSchema } from '@/lib/utils/spells/model/fields/grant-spell';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';
import {
    WfrpAdvantageDrainSchema,
    WfrpAilmentSchema,
    WfrpArmourWearSchema,
    WfrpAttackGateSchema,
    WfrpBackfireSchema,
    WfrpCastModSchema,
    WfrpCastVariantSchema,
    WfrpChannelGainSchema,
    WfrpCleanseSchema,
    WfrpCorruptionSchema,
    WfrpCritSchema,
    WfrpDenyAdvantageSchema,
    WfrpFortuneSchema,
    WfrpIgnoreConditionModsSchema,
    WfrpInvisibleSchema,
    WfrpMartyrSchema,
    WfrpNoFortuneSchema,
    WfrpOnCritTakenSchema,
    WfrpRerollSchema,
    WfrpSlaySchema,
    WfrpSuffocateSchema,
} from '@/systems/wfrp/rules/ability-effects';
import { CHAR_STATS } from '@/systems/wfrp/rules/characteristics/char-stat-keys';
import { DIFFICULTY_SL } from '@/systems/wfrp/rules/percentile/difficulty';
import { skillDef } from '@/systems/wfrp/rules/skills/catalog';
import { WFRP_TEST_KEYS } from '@/systems/wfrpmagic/rules/test-keys';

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
        if (!allowed) issues.push('{cast} is allowed only inside a grantAbility, an anchoredZone, a summon count, a teleport feet or a targeting maxTargets');
        else {
            const issue = castFormulaIssue(value.cast);

            if (issue) issues.push(issue);
        }

        return;
    }

    if (Array.isArray(value))
        return value.forEach((v) => walk(v, allowed, issues));

    if (isRecord(value)) {
        const inGrant =
            allowed || value.kind === 'grantAbility' || value.kind === 'anchoredZone';

        for (const v of Object.values(value)) walk(v, inGrant, issues);
    }
}

/** Fields outside a grant or zone that the cast freezes: a summon's count, a teleport's feet, a targeting's maxTargets */
const CAST_FIELDS: Record<string, string> = {
    summon: 'count',
    teleportSelf: 'feet',
    targeting: 'maxTargets',
};

function walkFields(e: Record<string, unknown>, kind: string, issues: string[]) {
    for (const [key, value] of Object.entries(e)) {
        walk(value, key === CAST_FIELDS[kind], issues);

        if (
            kind === 'targeting' &&
            key === 'maxTargets' &&
            isCastValue(value) &&
            /\bsl\b/.test(value.cast)
        )
            issues.push('{cast} in maxTargets resolves before the cast roll, so "sl" is not available there');
    }
}

/** `{cast}` is frozen only by a spell grant, an anchored zone or a named top-level field, so it is valid nowhere else; formulas must evaluate with the caster variables and `sl` */
export function castValueIssues(
    effects: unknown[],
    targeting?: unknown
): string[] {
    const issues: string[] = [];

    for (const e of effects) {
        if (!isRecord(e)) continue;

        if (e.kind === 'chooseOne' && Array.isArray(e.options)) {
            issues.push(...castValueIssues(e.options));
            continue;
        }

        if (typeof e.kind === 'string' && e.kind in CAST_FIELDS)
            walkFields(e, e.kind, issues);
        else
            walk(e, e.kind === 'grantAbility' || e.kind === 'anchoredZone', issues);
    }

    if (isRecord(targeting)) walkFields(targeting, 'targeting', issues);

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
    | 'body'
    | 'summon'
    | 'giftSpell'
    | 'teleport'
    | 'choice'
    | 'zone';

export const UNTIMED_SUPPORTS: readonly SupportEffect[] = [
    'fortune',
    'summon',
    'giftSpell',
    'teleport',
    'choice',
    'cleanse',
    'body',
];

export const CHAR_STAT_KEYS: readonly string[] = Object.values(CHAR_STATS);

/** A cleanse of the caster alone does not constrain who the spell targets (a drain heals the caster) */
export const isSelfCleanse = (e: Record<string, unknown>): boolean =>
    e.kind === 'wfrpCleanse' &&
    e.affects === 'self' &&
    WfrpCleanseSchema.safeParse(e).success;

const BODY_SCHEMAS = [WfrpCritSchema, WfrpCorruptionSchema, WfrpAilmentSchema];

const testOk = (test: unknown, difficulty: unknown, by?: unknown): boolean =>
    typeof test === 'string' &&
    (WFRP_TEST_KEYS.includes(test) ||
        (by === 'caster' && skillDef(test) !== undefined)) &&
    (difficulty === undefined ||
        (typeof difficulty === 'string' && difficulty in DIFFICULTY_SL));

/** A caster cost rolls plain dice (`1d10`); any other token is an unknown variable */
const casterCostOk = (e: Record<string, unknown>): boolean =>
    !isRecord(e.casterCost) ||
    (typeof e.casterCost.damage === 'string' &&
        /^\d{1,2}d\d{1,3}$/.test(e.casterCost.damage));

/** Crit, corruption and ailment effects: tests must be wfrp tests with a known difficulty */
export function bodyEffectOk(e: Record<string, unknown>): boolean {
    if (!BODY_SCHEMAS.some((s) => s.safeParse(e).success)) return false;

    if (!casterCostOk(e)) return false;

    return !isRecord(e.test) || testOk(e.test.test, e.test.difficulty, e.test.by);
}

const MISC_GRANT_SCHEMAS = [
    WfrpMartyrSchema,
    WfrpInvisibleSchema,
    WfrpNoFortuneSchema,
    WfrpSuffocateSchema,
    WfrpDenyAdvantageSchema,
    WfrpIgnoreConditionModsSchema,
    WfrpAdvantageDrainSchema,
    WfrpRerollSchema,
];

/** Test-mod flags, the Advantage drain aura */
export const grantMiscOk = (e: Record<string, unknown>): boolean =>
    MISC_GRANT_SCHEMAS.some((s) => s.safeParse(e).success) ||
    (WfrpAttackGateSchema.safeParse(e).success && testOk(e.test, e.difficulty));

/** A grant's crit reaction: a wfrp test, known difficulty, wfrp conditions */
export const onCritTakenOk = (e: Record<string, unknown>): boolean => {
    const parsed = WfrpOnCritTakenSchema.safeParse(e);

    return (
        parsed.success &&
        testOk(parsed.data.test, parsed.data.difficulty) &&
        parsed.data.onFail.every((f) =>
            (WFRP_CONDITION_KEYS as readonly string[]).includes(f.condition)
        )
    );
};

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

    if (
        e.kind === 'wfrpCleanse' &&
        WfrpCleanseSchema.safeParse(e).success &&
        casterCostOk(e)
    )
        return 'cleanse';

    if (
        (e.kind === 'wfrpCrit' || e.kind === 'wfrpCorruption' || e.kind === 'wfrpAilment') &&
        bodyEffectOk(e)
    )
        return 'body';

    if (e.kind === 'wfrpArmourWear' && WfrpArmourWearSchema.safeParse(e).success)
        return 'body';

    if (e.kind === 'wfrpSlay' && WfrpSlaySchema.safeParse(e).success)
        return 'body';

    if (e.kind === 'anchoredZone') return 'zone';

    if (e.kind === 'summon') return 'summon';

    if (e.kind === 'grantSpell') return 'giftSpell';

    if (e.kind === 'teleportSelf') return 'teleport';

    if (e.kind === 'chooseOne') return 'choice';

    return e.kind === 'charm' ? 'charm' : null;
}


/** A chooseOne option the wfrp engine honours besides summon, transform and grant: a spell-roll heal, a cleanse or an ailment/body row */
export const choiceEffectOk = (o: Record<string, unknown>): boolean =>
    (o.kind === 'heal' && JSON.stringify(o.amount) === JSON.stringify({ spellRoll: 100 })) ||
    (o.kind === 'wfrpCleanse' && WfrpCleanseSchema.safeParse(o).success && casterCostOk(o)) ||
    (o.kind === 'wfrpAilment' && bodyEffectOk(o));

/** A chooseOne of self grants earned by a won opposed test, cast on an enemy */
export const isRiderChoice = (e: Record<string, unknown>): boolean =>
    e.kind === 'chooseOne' &&
    Array.isArray(e.options) &&
    e.options.length > 0 &&
    e.options.every(
        (o) =>
            isRecord(o) &&
            o.kind === 'grantAbility' &&
            o.target === 'self' &&
            o.onSuccess === true
    );

/** A ranged cast aura (`rangeFt`) only makes sense for casts aimed into the area */
export const castModOk = (e: Record<string, unknown>): boolean =>
    WfrpCastModSchema.safeParse(e).success &&
    (e.rangeFt === undefined || e.direction === 'incoming');

/** Damage rider banking the caster's channelling pool */
export const channelGainOk = (e: Record<string, unknown>): boolean =>
    WfrpChannelGainSchema.safeParse(e).success;

export function giftSpellIssues(rec: Record<string, unknown>, issues: string[]) {
    if (!GrantSpellSchema.safeParse(rec).success)
        issues.push('grantSpell needs maxLevel and a duration');
}

const TELEPORT_KEYS: readonly string[] = ['kind', 'feet', 'departCondition'];

export function teleportIssues(rec: Record<string, unknown>, issues: string[]) {
    for (const key of Object.keys(rec))
        if (!TELEPORT_KEYS.includes(key))
            issues.push(`teleportSelf field "${key}" is not used by Grim spells`);

    if (rec.departCondition !== undefined && rec.departCondition !== 'surprised')
        issues.push('teleportSelf departCondition may only be "surprised"');
}

/** A caster-picked damage, backfire or lore-variant choice aimed at an enemy */
export const hostileChoiceOk = (o: Record<string, unknown>): boolean =>
    (o.kind === 'dealDamage' &&
        JSON.stringify(o.amount) === JSON.stringify({ spellRoll: 100 }) &&
        o.damageType === 'magic') ||
    (o.kind === 'wfrpBackfire' && WfrpBackfireSchema.safeParse(o).success) ||
    (o.kind === 'wfrpCastVariant' && WfrpCastVariantSchema.safeParse(o).success);

/** A choice of grants handed to the target (an ally's weapon boon) */
export const grantChoiceAlly = (options: Record<string, unknown>[]): boolean =>
    options.length > 0 &&
    options.every((o) => o.kind === 'grantAbility' && o.target === 'targets');

export function slPenaltyIssues(resolution: Record<string, unknown>, issues: string[]) {
    const v = resolution.slPenaltyPer;

    if (v !== undefined && !(Number.isInteger(v) && (v as number) >= 1))
        issues.push('systemTest slPenaltyPer must be a positive integer');
}
