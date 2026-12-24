import type { AbilityError } from '../../abilities/editor-validation';

import type { ErrorParams } from '@/lib/constants/api-errors';
import {
    SpellEffectSchema,
    SpellResolutionSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

function bounds(issue: object): ErrorParams {
    const { minimum, maximum } = issue as {
        minimum?: unknown;
        maximum?: unknown;
    };

    const out: ErrorParams = {};

    if (typeof minimum === 'number') out.minimum = minimum;

    if (typeof maximum === 'number') out.maximum = maximum;

    return out;
}

type ErrorsByPath = Record<string, AbilityError[]>;

function collect(
    schema: typeof SpellEffectSchema | typeof SpellTargetingSchema | typeof SpellResolutionSchema,
    value: unknown,
    root: readonly PropertyKey[],
    byPath: ErrorsByPath
): void {
    const parsed = schema.safeParse(value);

    if (parsed.success) return;

    for (const issue of parsed.error.issues)
        (byPath[[...root, ...issue.path].join('.')] ??= []).push({
            message: issue.message,
            params: {
                ...(issue as { params?: ErrorParams }).params,
                ...bounds(issue),
            },
        });
}

/** Schema errors of the effects by editor path, e.g. `effects.0.amount` */
export function spellEffectErrors(effects: readonly unknown[]): ErrorsByPath {
    const byPath: ErrorsByPath = {};

    effects.forEach((effect, i) =>
        collect(SpellEffectSchema, effect, ['effects', i], byPath)
    );

    return byPath;
}

/** Schema errors of the rest of the form, e.g. `targeting.zone.onEnter.effects.0.amount` */
export function spellCastErrors(form: {
    targeting: unknown;
    resolution: unknown;
}): ErrorsByPath {
    const byPath: ErrorsByPath = {};

    collect(SpellTargetingSchema, form.targeting, ['targeting'], byPath);
    collect(SpellResolutionSchema, form.resolution, ['resolution'], byPath);

    return byPath;
}
