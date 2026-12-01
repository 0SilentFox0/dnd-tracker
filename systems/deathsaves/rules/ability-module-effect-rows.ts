import { textRef } from '@/lib/i18n/text-ref';
import { isDying } from '@/lib/utils/abilities/engine/core/participants';
import { each } from '@/lib/utils/abilities/registry/effects/each';
import type { SystemEffectRowInput } from '@/lib/utils/abilities/registry/effects/system-row';
import type { EffectApplyInput } from '@/lib/utils/abilities/registry/effects/types';
import { TARGET_FIELD } from '@/lib/utils/abilities/registry/fields';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg } from '@/lib/utils/abilities/segments';
import {
    deathSavesOf,
    FRESH_DEATH_SAVES,
    withDeathSaves,
} from '@/systems/deathsaves/rules/state';

type Stabilize = Extract<Effect, { kind: 'stabilize' }>;

function applyStabilize(input: EffectApplyInput<Stabilize>) {
    const { ability } = input;

    return each(
        input,
        (p) =>
            isDying(p) && !deathSavesOf(p)?.stable
                ? withDeathSaves(p, { ...FRESH_DEATH_SAVES, stable: true })
                : null,
        (names) =>
            textRef('abilityText.log.stabilize', {
                ability: ability.name,
                target: names,
            })
    );
}

const stabilize = {
    kind: 'stabilize',
    row: {
        kind: 'stabilize',
        static: false,
        fields: [TARGET_FIELD],
        describe: () => [seg('summary.effects.stabilize')],
        apply: applyStabilize,
    },
    defaults: {},
} as const;

export const DEATHSAVES_MODULE_EFFECT_ROWS = [
    stabilize,
] as const satisfies readonly SystemEffectRowInput[];
