'use client';

import type { FieldProps } from './FieldRenderer';

import {
    ConditionEditor,
    DEFAULT_CONDITION,
} from '@/components/abilities/editor/ConditionEditor';
import type { Condition } from '@/lib/utils/abilities/schema';

export function ConditionField({
    id,
    value,
    onChange,
}: FieldProps<Condition | undefined>) {
    return (
        <ConditionEditor
            condition={value ?? DEFAULT_CONDITION}
            path={id}
            actions={{
                onChange,
                onRemove: () => onChange(DEFAULT_CONDITION),
            }}
        />
    );
}
