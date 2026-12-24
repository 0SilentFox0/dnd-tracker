import { each, immuneTo } from '@/lib/utils/abilities/registry/effects/each';
import type { EffectApplyInput } from '@/lib/utils/abilities/registry/effects/types';
import {
    type Effect,
    seg,
    type SystemEffectRowInput,
    TARGET_FIELD,
    textRef,
} from '@/lib/utils/battle/kit';
import { signed } from '@/lib/utils/common/format';
import {
    clampMorale,
    moraleCapOf,
    withMorale,
} from '@/systems/morale/rules/cap';
import { moraleOf } from '@/systems/morale/rules/participant-ext';

type ChangeMorale = Extract<Effect, { kind: 'changeMorale' }>;

function applyChangeMorale(input: EffectApplyInput<ChangeMorale>) {
    const { ability, effect } = input;

    return each(
        input,
        (p) => {
            const before = moraleOf(p);

            const morale = clampMorale(before + effect.delta, moraleCapOf(p));

            return morale === before ? null : withMorale(p, morale);
        },
        (names) =>
            textRef('abilityText.log.morale', {
                ability: ability.name,
                target: names,
                delta: signed(effect.delta),
            }),
        (p) =>
            effect.delta < 0 &&
            immuneTo(input.participants, p.basicInfo.id, 'fear')
    );
}

const changeMorale = {
    kind: 'changeMorale',
    row: {
        kind: 'changeMorale',
        static: false,
        fields: [{ name: 'delta', input: 'number' }, TARGET_FIELD],
        describe: (e: ChangeMorale) => [
            seg('summary.effects.changeMorale', { delta: signed(e.delta) }),
        ],
        apply: applyChangeMorale,
    },
    defaults: { delta: 1 },
} as const;

export const MORALE_MODULE_EFFECT_ROWS = [
    changeMorale,
] as const satisfies readonly SystemEffectRowInput[];
