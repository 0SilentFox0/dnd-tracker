import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { assertValidSystem } from '@/lib/server/campaigns/rules/modules';
import { ContentError } from '@/lib/server/content/errors';
import type { Ruleset, RulesetPatch } from '@/lib/utils/rules/schema';
import { mergeRules, parseRules } from '@/lib/utils/rules/schema';
import { storedModules } from '@/lib/utils/rules/systems/catalog';

/** The stored rules with a patch over them, and the JSON a save would write */
export function mergedRules(
    raw: unknown,
    patch: RulesetPatch
): { rules: Ruleset; after: Prisma.InputJsonObject } {
    const current = parseRules(raw);

    const { confirm: _confirm, _base, conversion: _conversion, ...rest } = patch;

    const keyChanged =
        !!patch.system?.key && patch.system.key !== current.system.key;

    let modules: string[] | undefined;

    if (patch.system?.modules || keyChanged) {
        const next = {
            key: patch.system?.key ?? current.system.key,
            ...(patch.system?.modules && { modules: patch.system.modules }),
        };

        assertValidSystem(next);

        modules = patch.system?.modules && storedModules(next);
    }

    const merged = mergeRules(
        current,
        modules ? { ...rest, system: { ...rest.system, modules } } : rest,
        raw
    );

    if (!merged.ok)
        throw new ContentError(API_ERRORS.INVALID_RULES, 400, merged.issues);

    return {
        rules: merged.rules,
        after: (merged.stored ?? merged.rules) as Prisma.InputJsonObject,
    };
}
