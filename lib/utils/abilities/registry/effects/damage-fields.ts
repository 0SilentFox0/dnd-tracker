import type { FieldMeta } from '../fields';

export const DEAL_DAMAGE_TAIL_FIELDS: FieldMeta[] = [
    { name: 'delayIfBeyond.feet', input: 'number', optional: true },
    { name: 'delayIfBeyond.perRoundFeet', input: 'number', optional: true },
    { name: 'fall', input: 'toggle', optional: true },
];
