import { isRecord } from '@/lib/utils/common/records/is-record';
import { paymentChanged } from '@/lib/utils/rules/magic-layers/payment-lock';
import { mechanicLabel } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { mechanicConflicts } from '@/lib/utils/rules/mechanics/mechanic-conflicts';
import { type Ruleset, safeParseRules } from '@/lib/utils/rules/schema';
import { systemIssues } from '@/lib/utils/rules/section-registry';
import { sectionSchemas } from '@/lib/utils/rules/section-shapes';
import { getRule, setRule } from '@/lib/utils/rules/sections';
import { missingFixed, moduleChange } from '@/lib/utils/rules/systems/catalog';
import { diffRules } from '@/lib/utils/rules-history/diff';
import type {
    RestoreBlock,
    RestorePlan,
    RestoreWarning,
} from '@/types/rules-history';
import type { LogLine } from '@/types/text';

const customOf = (raw: unknown): unknown[] => {
    const list =
        isRecord(raw) && isRecord(raw.conditions)
            ? raw.conditions.custom
            : undefined;

    return Array.isArray(list) ? list : [];
};

const conditionsOf = (rules: Ruleset): Ruleset['conditions']['custom'] =>
    getRule(rules, 'conditions.custom') as Ruleset['conditions']['custom'];

export function vanishingConditions(
    current: unknown,
    target: unknown
): { key: string; name: string }[] {
    const now = safeParseRules(current);

    const then = safeParseRules(target);

    if (!now.ok || !then.ok) return [];

    const stays = new Set(conditionsOf(then.rules)?.map((c) => c.key));

    return (conditionsOf(now.rules) ?? [])
        .filter((c) => !stays.has(c.key))
        .map(({ key, name }) => ({ key, name }));
}

function mechanicsOff(rules: Ruleset): LogLine[] {
    const ids = mechanicConflicts(rules).find(
        (c) => c.code === 'effectOff'
    )?.mechanicIds;

    return rules.customMechanics.list
        .filter((m) => ids?.includes(m.id))
        .map(mechanicLabel);
}

const UNREADABLE: RestorePlan = {
    next: null,
    changes: [],
    warnings: [],
    blocked: 'unreadable',
};

/** Both the preview and the rollback itself; `current` and `target` are raw stored JSON */
export function planRestore({
    current,
    target,
    usedConditions,
    facts,
}: {
    current: unknown;
    target: unknown;
    usedConditions: ReadonlySet<string>;
    facts: {
        systemLocked: boolean;
        hasCharacters: boolean;
        inBattle: boolean;
    };
}): RestorePlan {
    const now = safeParseRules(current);

    const then = safeParseRules(target);

    if (!now.ok || !then.ok || !isRecord(target)) return UNREADABLE;

    const next: Record<string, unknown> = { ...target };

    const warnings: RestoreWarning[] = [];

    const system = sectionSchemas.system.parse(target.system);

    const invalid =
        systemIssues(system).length > 0 || missingFixed(system).length > 0;

    if (invalid) {
        if (system.key !== now.rules.system.key || !isRecord(current))
            return UNREADABLE;

        next.system = current.system;
    }

    let blocked: RestoreBlock | null = null;

    const kept = vanishingConditions(current, target).filter((c) =>
        usedConditions.has(c.key)
    );

    if (kept.length > 0) {
        const keys = new Set<unknown>(kept.map((c) => c.key));

        // an unreadable list of the target is already lost to every reader
        const base = conditionsOf(then.rules) ? customOf(target) : [];

        const custom = [
            ...base,
            ...customOf(current).filter((c) => isRecord(c) && keys.has(c.key)),
        ];

        next.conditions = {
            ...(isRecord(target.conditions) ? target.conditions : {}),
            custom,
        };

        // past the limit of the list a reader would drop all of it
        if (!sectionSchemas.conditions.shape.custom.safeParse(custom).success)
            blocked = 'conditionsLimit';

        warnings.push({
            code: 'conditionsKept',
            names: kept.map((c) => c.name),
        });
    }

    if (invalid) warnings.push({ code: 'modulesKept' });

    const after = safeParseRules(next);

    if (!after.ok) return UNREADABLE;

    const change = moduleChange(now.rules.system, after.rules.system);

    if (change.setup.length > 0 && facts.hasCharacters)
        warnings.push({ code: 'heroesRecalculated', modules: change.setup });

    const off = mechanicsOff(after.rules);

    if (off.length > 0) warnings.push({ code: 'mechanicsOff', names: off });

    if (facts.systemLocked && after.rules.system.key !== now.rules.system.key)
        blocked = 'systemLocked';
    else if (facts.inBattle && change.changed) blocked = 'modulesInBattle';
    else if (
        !blocked &&
        facts.hasCharacters &&
        facts.inBattle &&
        paymentChanged(current, next)
    )
        blocked = 'paymentInBattle';

    // over the limit the parsed list is empty, which would show every condition as removed
    const shown =
        blocked === 'conditionsLimit'
            ? setRule(after.rules, 'conditions.custom', [
                  ...(conditionsOf(then.rules) ?? []),
                  ...(conditionsOf(now.rules) ?? []).filter((c) =>
                      usedConditions.has(c.key)
                  ),
              ])
            : after.rules;

    return {
        next,
        changes: diffRules(now.rules, shown),
        warnings,
        blocked,
    };
}
