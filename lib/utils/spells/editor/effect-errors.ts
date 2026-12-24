import type { ErrorParams } from '@/lib/constants/api-errors';
import type { AbilityError } from '@/lib/utils/abilities/editor';
import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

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

/** Schema errors of the effects by editor path, e.g. `effects.0.amount` */
export function spellEffectErrors(
    effects: readonly unknown[]
): Record<string, AbilityError[]> {
    const byPath: Record<string, AbilityError[]> = {};

    effects.forEach((effect, i) => {
        const parsed = SpellEffectSchema.safeParse(effect);

        if (parsed.success) return;

        for (const issue of parsed.error.issues)
            (byPath[['effects', i, ...issue.path].join('.')] ??= []).push({
                message: issue.message,
                params: {
                    ...(issue as { params?: ErrorParams }).params,
                    ...bounds(issue),
                },
            });
    });

    return byPath;
}
