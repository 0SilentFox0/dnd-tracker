'use client';

import type { FieldProps } from './FieldRenderer';

import { DraftInput } from '@/components/ui/draft-input';

type Range = { maxFeet: number; dice: string };

const show = (value: Range[] | undefined) =>
    (value ?? []).map((r) => `${r.maxFeet}:${r.dice}`).join(', ');

export function DistanceDiceField({
    id,
    value,
    onChange,
}: FieldProps<Range[] | undefined>) {
    return (
        <DraftInput
            id={id}
            placeholder="10:5d6, 60:4d6, 120:3d6"
            value={show(value)}
            onChange={(text) => {
                const ranges = text.split(',').flatMap((part) => {
                    const [feet, dice] = part.split(':').map((x) => x.trim());

                    return Number(feet) > 0 && dice
                        ? [{ maxFeet: Number(feet), dice }]
                        : [];
                });

                onChange(ranges.length ? ranges : undefined);
            }}
        />
    );
}
