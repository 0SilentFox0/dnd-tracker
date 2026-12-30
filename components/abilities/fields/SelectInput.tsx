'use client';

import type { FieldProps } from './FieldRenderer';

import { SelectField } from '@/components/ui/select-field';

export function SelectInput({
    id,
    value,
    onChange,
    meta,
}: FieldProps<string | undefined>) {
    const options = (meta.options ?? []).map((o) => ({
        ...o,
        label: o.label ?? o.value,
    }));

    const groupNames = [
        ...new Set(options.map((o) => o.group).filter((g): g is string => !!g)),
    ];

    return (
        <SelectField
            id={id}
            value={value ?? ''}
            options={options}
            groups={
                groupNames.length
                    ? groupNames.map((label) => ({
                          label,
                          options: options.filter((o) => o.group === label),
                      }))
                    : undefined
            }
            allowNone={meta.optional}
            noneLabel="—"
            onValueChange={(v) => onChange(v === '' ? undefined : v)}
        />
    );
}

/** A `numeric` field keeps a number while the control works with strings */
export function MetaSelect({
    value,
    onChange,
    ...props
}: FieldProps<unknown> & { value: never }) {
    if (!props.meta.numeric)
        return <SelectInput {...props} value={value} onChange={onChange} />;

    return (
        <SelectInput
            {...props}
            value={String(value ?? '')}
            onChange={(v) =>
                onChange(v === undefined ? undefined : Number(v))
            }
        />
    );
}
