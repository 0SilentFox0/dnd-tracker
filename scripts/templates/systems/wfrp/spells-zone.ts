import '@/lib/utils/rules/systems/registry';
import { FORMULA_VARIABLES } from '@/lib/utils/abilities/engine/core/formula/flat';
import { tryEvaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { expandDice } from '@/lib/utils/common/dice';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { AnchoredZoneSchema } from '@/lib/utils/spells/model/schema';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';
import { DIFFICULTY_SL } from '@/systems/wfrp/rules/percentile/difficulty';
import { WFRP_TEST_KEYS } from '@/systems/wfrpmagic/rules/test-keys';

const TRIGGERS = ['onEnter', 'onTurnStart', 'onExit', 'onTurnEnd', 'onMove'];

const ZONE_EFFECTS = ['applyCondition', 'heal'];

const formulaOk = (formula: unknown): boolean =>
    typeof formula === 'string' &&
    tryEvaluateFormula(
        expandDice(formula, 'average'),
        Object.fromEntries(FORMULA_VARIABLES.map((k) => [k, 1]))
    ) !== null;

function effectIssues(
    what: string,
    e: unknown,
    anchored: boolean,
    issues: string[]
) {
    if (!isRecord(e)) return;

    if (anchored && !ZONE_EFFECTS.includes(String(e.kind)))
        return void issues.push(
            `${what} effect "${String(e.kind)}" is not allowed in a Grim anchoredZone (applyCondition or heal)`
        );

    if (e.kind === 'applyCondition') {
        if (
            typeof e.condition !== 'string' ||
            !(WFRP_CONDITION_KEYS as readonly string[]).includes(e.condition)
        )
            issues.push(
                `${what} condition "${String(e.condition)}" is not a wfrp condition`
            );

        if (e.strength !== undefined && e.condition !== 'entangled')
            issues.push(`${what} strength is only for entangled`);

        if (isRecord(e.strength) && !formulaOk(e.strength.formula))
            issues.push(`${what} strength formula does not evaluate`);
    }

    if (e.kind === 'heal' && isRecord(e.amount) && 'formula' in e.amount)
        if (!formulaOk(e.amount.formula))
            issues.push(`${what} heal formula does not evaluate`);
}

function testIssues(what: string, t: unknown, issues: string[]) {
    if (!isRecord(t)) return;

    const { test, difficulty } = t;

    if (typeof test !== 'string' || !WFRP_TEST_KEYS.includes(test))
        issues.push(`${what} test "${String(test)}" is not a wfrp test`);

    if (
        difficulty !== undefined &&
        !(typeof difficulty === 'string' && difficulty in DIFFICULTY_SL)
    )
        issues.push(
            `${what} difficulty "${String(difficulty)}" is not a wfrp difficulty`
        );
}

function triggerIssues(
    what: string,
    t: unknown,
    anchored: boolean,
    issues: string[]
) {
    if (!isRecord(t)) return;

    testIssues(what, t.systemTest, issues);

    if (isRecord(t.who) && Object.keys(t.who).length === 0)
        issues.push(`${what} who needs tags or exceptTags`);

    for (const e of Array.isArray(t.effects) ? t.effects : [])
        effectIssues(what, e, anchored, issues);
}

/** A Grim zone trigger fires WFRP conditions and heals; its damage would bypass wfrp soak (spec §9) */
export function anchoredZoneIssues(
    rec: Record<string, unknown>,
    issues: string[]
) {
    if (!AnchoredZoneSchema.safeParse(rec).success)
        return void issues.push('anchoredZone does not match the schema');

    if (rec.onEnter === undefined && rec.onTurnStart === undefined)
        issues.push('anchoredZone needs onEnter or onTurnStart');

    for (const key of ['onEnter', 'onTurnStart'])
        triggerIssues(`anchoredZone ${key}`, rec[key], true, issues);
}

/** Template zones keep their trigger set; only conditions, tests and strength are checked */
export function templateZoneIssues(zone: unknown, issues: string[]) {
    if (!isRecord(zone)) return;

    for (const key of TRIGGERS)
        triggerIssues(`zone ${key}`, zone[key], false, issues);

    if (isRecord(zone.barrier))
        testIssues('zone barrier', zone.barrier.test, issues);
}

const TOUCH_FEET = 5;

const isBarrierZone = (zone: unknown): boolean =>
    isRecord(zone) &&
    (isRecord(zone.barrier) || isRecord(zone.blocksMissiles));

/** Returns true when the targeting carries a barrier zone (the rest of the targeting rules then do not apply) */
export function barrierZoneIssues(
    targeting: Record<string, unknown>,
    issues: string[]
): boolean {
    if (!isBarrierZone(targeting.zone)) return false;

    if (targeting.kind !== 'template' || targeting.side !== 'all')
        issues.push('a barrier zone needs a template with side "all"');

    if (targeting.range !== TOUCH_FEET)
        issues.push(`a barrier zone is cast at range ${TOUCH_FEET}`);

    return true;
}
