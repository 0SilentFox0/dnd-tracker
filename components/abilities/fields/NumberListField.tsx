'use client';

import type { FieldProps } from './FieldRenderer';

import { DraftInput } from '@/components/ui/draft-input';

export function NumberListField({
    id,
    value,
    onChange,
}: FieldProps<number[] | undefined>) {
    return (
        <DraftInput
            id={id}
            inputMode="numeric"
            placeholder="1, 2"
            value={(value ?? []).join(', ')}
            onChange={(text) => {
                const nums = text
                    .split(',')
                    .map((x) => Number(x.trim()))
                    .filter((n) => Number.isFinite(n) && n > 0);

                onChange(nums.length ? nums : undefined);
            }}
        />
    );
}
