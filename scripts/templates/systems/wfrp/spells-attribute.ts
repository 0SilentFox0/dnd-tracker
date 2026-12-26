import '@/lib/utils/rules/systems/registry';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/constants/conditions';
import { DIFFICULTY_SL } from '@/systems/wfrp/rules/percentile/difficulty';
import { WFRP_TEST_KEYS } from '@/systems/wfrpmagic/rules/test-keys';

const conditionIssue = (what: string, key: unknown, allowed: readonly string[]) =>
    typeof key === 'string' && allowed.includes(key)
        ? null
        : `${what} "${String(key)}" is not an allowed wfrp condition`;

function testIssues(what: string, t: unknown, issues: string[]) {
    if (!isRecord(t)) return;

    if (typeof t.test !== 'string' || !WFRP_TEST_KEYS.includes(t.test))
        issues.push(`${what} test "${String(t.test)}" is not a wfrp test`);

    if (
        t.difficulty !== undefined &&
        !(typeof t.difficulty === 'string' && t.difficulty in DIFFICULTY_SL)
    )
        issues.push(
            `${what} difficulty "${String(t.difficulty)}" is not a wfrp difficulty`
        );
}

/** Checks of the v2 fields of one attribute entry; `allowed` are the conditions a spell may inflict */
export function attributeEntryIssues(
    entry: Record<string, unknown>,
    allowed: readonly string[],
    issues: string[]
) {
    const known = WFRP_CONDITION_KEYS as readonly string[];

    if (typeof entry.endTest === 'string' && !WFRP_TEST_KEYS.includes(entry.endTest))
        issues.push(`attribute endTest "${entry.endTest}" is not a wfrp test`);

    testIssues('attribute roundTest', entry.roundTest, issues);
    testIssues('attribute resist', entry.resist, issues);

    if (isRecord(entry.roundTest)) {
        const { onFail, at } = entry.roundTest;

        if (isRecord(onFail) && onFail.pending === undefined) {
            const issue = conditionIssue('attribute roundTest onFail', onFail.condition, allowed);

            if (issue) issues.push(issue);
        } else if (onFail === 'loseTurn' && at !== 'roundStart')
            issues.push('attribute roundTest loseTurn needs at "roundStart"');
    }

    if (isRecord(entry.then)) {
        const issue = conditionIssue('attribute then', entry.then.condition, allowed);

        if (issue) issues.push(issue);

        if (entry.rounds === undefined)
            issues.push('attribute then needs rounds');
    }

    if (isRecord(entry.ifState)) {
        const { condition, swap } = entry.ifState;

        if (typeof condition !== 'string' || !known.includes(condition))
            issues.push(`attribute ifState condition "${String(condition)}" is not a wfrp condition`);

        const issue = swap === 'unconscious' ? null : conditionIssue('attribute ifState swap', swap, allowed);

        if (issue) issues.push(issue);
    }

    if (
        entry.condition === 'spellbound' &&
        !isRecord(entry.roundTest) &&
        !isRecord(entry.moveTest)
    )
        issues.push('attribute spellbound needs a roundTest or a moveTest');

    if (entry.strength !== undefined && entry.condition !== 'entangled')
        issues.push('attribute strength is only for entangled');

    if (entry.lock && entry.rounds === undefined && entry.endTest === undefined)
        issues.push('attribute lock needs rounds or an endTest');
}
