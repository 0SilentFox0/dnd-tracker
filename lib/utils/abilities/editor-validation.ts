import type { ErrorParams } from '@/lib/constants/api-errors';
import { issueParams } from '@/lib/i18n/translate/translate-issue';
import { columnRefIssues } from '@/lib/utils/abilities/class-columns';
import { AbilitiesSchema, AbilitySchema } from '@/lib/utils/abilities/schema';
import { ITEM_CHARGES_KEY } from '@/lib/utils/items/pools';
import { limitOf, type LimitRules } from '@/lib/utils/rules/systems/limits';
import {
    changedLimitValues,
    limitIssue,
    nestedLimitValues,
} from '@/lib/utils/rules/systems/nested-limits';
import type { OwnerColumn } from '@/types/characters/hero-classes';

export type AbilityError = string | { message: string; params?: ErrorParams };

export function validateAbilities(
    list: unknown[],
    opts: {
        classColumns?: readonly OwnerColumn[];
        itemCharges?: boolean;
        attacks?: readonly { name: string }[];
        spellIds?: readonly string[];
        /** The campaign's rules narrow what the schema admits; `stored` values are kept */
        limits?: { rules: LimitRules; stored?: readonly unknown[] };
    } = {}
): { ok: boolean; errorsByPath: Record<string, AbilityError[]> } {
    const errorsByPath: Record<string, AbilityError[]> = {};

    const push = (path: PropertyKey[], message: string, params?: ErrorParams) =>
        (errorsByPath[path.map(String).join('.')] ??= []).push(
            params ? { message, params } : message
        );

    const r = AbilitiesSchema.safeParse(list);

    if (!r.success)
        for (const issue of r.error.issues)
            push(
                issue.path,
                issue.message,
                issueParams(issue as { message: string; params?: ErrorParams })
            );

    for (const { kind, value, place, path = [] } of changedLimitValues(
        nestedLimitValues(list),
        nestedLimitValues(opts.limits?.stored)
    )) {
        const issue = limitIssue(
            value,
            limitOf(opts.limits?.rules, kind, place)
        );

        // replaces what the schema said about its wider bound
        if (issue) errorsByPath[path.join('.')] = [issue];
    }

    list.forEach((raw, i) => {
        const one = AbilitySchema.safeParse(raw);

        if (!one.success) return;

        const perform = one.data.perform;

        one.data.effects.forEach((e, ei) => {
            if (
                e.kind === 'damageBonus' &&
                typeof e.flat === 'object' &&
                'spellRoll' in e.flat
            )
                push(
                    [i, 'effects', ei, 'flat'],
                    'abilities.validation.spellRollOnlyInSpell'
                );
        });

        if (
            perform?.kind === 'attack' &&
            opts.attacks &&
            !opts.attacks.some(
                (a) =>
                    a.name.toLocaleLowerCase() ===
                    perform.attack.toLocaleLowerCase()
            )
        )
            push(
                [i, 'perform', 'attack'],
                'abilities.validation.attackNotFound'
            );

        if (
            perform?.kind === 'spell' &&
            opts.spellIds &&
            !opts.spellIds.includes(perform.spellId)
        )
            push(
                [i, 'perform', 'spellId'],
                'abilities.validation.spellNotFound'
            );

        const checked =
            opts.itemCharges && one.data.limits?.pool?.key === ITEM_CHARGES_KEY
                ? {
                      ...one.data,
                      limits: { ...one.data.limits, pool: undefined },
                  }
                : one.data;

        for (const issue of columnRefIssues(
            [checked],
            opts.classColumns ?? null
        ))
            push([i, ...issue.path.slice(1)], issue.message, issue.params);
    });

    return { ok: Object.keys(errorsByPath).length === 0, errorsByPath };
}
