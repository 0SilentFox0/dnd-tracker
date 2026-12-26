import { describeApplyCondition } from './condition-describe';
import { APPLY_CONDITION_FIELDS } from './condition-fields';
import { applyBerserk, applyCharm, describeBerserk, describeCharm } from './control';

import { applyGrantAction, describeGrantAction } from '@/lib/utils/abilities/registry/effects/state';
import { applyCondition } from '@/lib/utils/abilities/registry/effects/state/conditions';
import type { EffectRows } from '@/lib/utils/abilities/registry/effects/types';
import { REQUIRED_DURATION_FIELD, TARGET_FIELD } from '@/lib/utils/abilities/registry/fields';
import { RESTRICTED_ACTION_KINDS } from '@/lib/utils/abilities/schema/kinds';

export const CONTROL_EFFECT_ROWS: EffectRows<
    'berserk' | 'charm' | 'applyCondition' | 'grantAction'
> = {
    berserk: {
        kind: 'berserk',
        static: false,
        fields: [
            { name: 'damageBonusPercent', input: 'number' },
            { name: 'affectsHeroes', input: 'toggle', optional: true },
            TARGET_FIELD,
            REQUIRED_DURATION_FIELD,
        ],
        describe: describeBerserk,
        apply: applyBerserk,
    },
    charm: {
        kind: 'charm',
        static: false,
        fields: [
            TARGET_FIELD,
            REQUIRED_DURATION_FIELD,
            { name: 'affectsHeroes', input: 'toggle', optional: true },
            { name: 'linkedToCondition', input: 'toggle', optional: true },
        ],
        describe: describeCharm,
        apply: applyCharm,
    },
    applyCondition: {
        kind: 'applyCondition',
        static: false,
        fields: APPLY_CONDITION_FIELDS,
        describe: describeApplyCondition,
        apply: applyCondition,
    },
    grantAction: {
        kind: 'grantAction',
        static: false,
        fields: [
            { name: 'extraActions', input: 'number', optional: true },
            {
                name: 'only',
                input: 'multiselect',
                optional: true,
                options: RESTRICTED_ACTION_KINDS.map((value) => ({ value })),
                visibleWhen: (v) => !!v.extraActions,
            },
            { name: 'itemAttacks', input: 'number', optional: true },
            { name: 'free', input: 'toggle', optional: true },
            { name: 'refreshAction', input: 'toggle', optional: true },
            { name: 'refreshBonusAction', input: 'toggle', optional: true },
            { name: 'refreshReaction', input: 'toggle', optional: true },
            TARGET_FIELD,
        ],
        describe: describeGrantAction,
        apply: applyGrantAction,
    },
};
