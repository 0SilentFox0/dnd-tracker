import type { EffectApplyInput } from '@/lib/utils/battle/kit';
import {
    type Effect,
    isDying,
    seg,
    type SystemEffectRowInput,
    TARGET_FIELD,
    textRef,
} from '@/lib/utils/battle/kit';
import { each } from '@/lib/utils/systems-kit/abilities';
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
