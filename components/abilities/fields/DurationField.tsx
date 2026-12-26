'use client';

import type { FieldProps } from './FieldRenderer';
import { FlatField } from './FlatField';

import type { Duration, Rounds } from '@/lib/utils/abilities/schema';

export function DurationField({
    id,
    value,
    meta,
    onChange,
}: FieldProps<Duration | undefined>) {
    return (
        <FlatField
            id={id}
            noScale
            meta={meta}
            value={value?.rounds}
            onChange={(v) =>
                onChange(
                    v === undefined
                        ? undefined
                        : { ...value, rounds: v as Rounds }
                )
            }
        />
    );
}
