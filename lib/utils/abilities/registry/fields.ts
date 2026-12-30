export type FieldInput =
    | 'number'
    | 'text'
    | 'select'
    | 'multiselect'
    | 'amount'
    | 'flat'
    | 'castValue'
    | 'target'
    | 'duration'
    | 'effects'
    | 'strings'
    | 'toggle'
    | 'numberList'
    | 'distanceDice'
    | 'spells'
    | 'unit'
    | 'saveEnds'
    | 'escapeDc'
    | 'match'
    | 'condition'
    | 'saveAbility'
    /** A scale of the campaign */
    | 'scale';

export interface FieldMeta {
    name: string;
    input: FieldInput;
    options?: readonly { value: string }[];
    optionsKeyPrefix?: string;
    optional?: boolean;
    /** Shared `abilityEditor.fields.*` label to reuse when the field name has none of its own. */
    labelKey?: string;
    visibleWhen?: (value: Record<string, unknown>) => boolean;
    /** Not offered by rules without temporary hit points */
    needsTempHp?: true;
    /** Not offered by rules without degrees of success */
    needsDegrees?: true;
    /** A `select` whose stored value is a number */
    numeric?: true;
    /** For `strings` over structured items: how an item is shown and how a typed token maps back (reusing the previous item keeps its other fields). */
    listCodec?: {
        show: (item: unknown) => string;
        parse: (
            token: string,
            previous: readonly unknown[],
            index: number
        ) => unknown;
    };
}

export const TARGET_FIELD: FieldMeta = {
    name: 'target',
    input: 'target',
    optional: true,
};

export const DURATION_FIELD: FieldMeta = {
    name: 'duration',
    input: 'duration',
    optional: true,
};

export const REQUIRED_DURATION_FIELD: FieldMeta = {
    ...DURATION_FIELD,
    optional: false,
};

export const AMOUNT_FIELD: FieldMeta = { name: 'amount', input: 'amount' };

export const tempHpToggle = (name: string): FieldMeta => ({
    name,
    input: 'toggle',
    optional: true,
    needsTempHp: true,
});

export interface LocalizedFieldMeta extends Omit<FieldMeta, 'options'> {
    label: string;
    options?: readonly { value: string; label: string; group?: string }[];
}
