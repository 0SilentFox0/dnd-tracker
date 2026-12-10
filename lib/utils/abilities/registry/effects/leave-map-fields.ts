import { DURATION_FIELD, type FieldMeta, TARGET_FIELD } from '../fields';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import {
    LEAVE_MAP_MODES,
} from '@/lib/utils/abilities/schema/kinds';
import { LEAVE_MAP_CONDITIONS } from '@/lib/utils/abilities/schema/leave-map';

const engulfedOnly = (v: Record<string, unknown>) => v.mode === 'engulfed';

export const LEAVE_MAP_FIELDS: FieldMeta[] = [
    {
        name: 'mode',
        input: 'select',
        options: LEAVE_MAP_MODES.map((value) => ({ value })),
    },
    {
        name: 'escape.ability',
        input: 'select',
        optional: true,
        options: ABILITY_KEYS.map((value) => ({ value })),
    },
    { name: 'escape.dc', input: 'number', optional: true },
    {
        name: 'dot.amount',
        input: 'amount',
        optional: true,
        visibleWhen: engulfedOnly,
    },
    {
        name: 'dot.damageType',
        input: 'text',
        optional: true,
        visibleWhen: engulfedOnly,
    },
    {
        name: 'dot.tick',
        input: 'select',
        optional: true,
        options: [{ value: 'sourceTurnStart' }],
        visibleWhen: engulfedOnly,
    },
    {
        name: 'conditions',
        input: 'multiselect',
        optional: true,
        options: LEAVE_MAP_CONDITIONS.map((value) => ({ value })),
        optionsKeyPrefix: 'options.conditions',
        visibleWhen: engulfedOnly,
    },
    { name: 'maxHeld', input: 'number', optional: true, visibleWhen: engulfedOnly },
    {
        name: 'regurgitate.damage',
        input: 'number',
        optional: true,
        visibleWhen: engulfedOnly,
    },
    {
        name: 'regurgitate.dc',
        input: 'number',
        optional: true,
        visibleWhen: engulfedOnly,
    },
    {
        name: 'regurgitate.feet',
        input: 'number',
        optional: true,
        visibleWhen: engulfedOnly,
    },
    TARGET_FIELD,
    { ...DURATION_FIELD, optional: false },
];
