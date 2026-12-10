'use client';

import type { FieldProps } from './FieldRenderer';

import { Input } from '@/components/ui/input';

export function TextField({
    id,
    value,
    onChange,
    meta,
}: FieldProps<string | unknown[] | undefined>) {
    const list = meta.input === 'strings';

    const codec = meta.listCodec;

    const text = Array.isArray(value)
        ? value.map((v) => (codec ? codec.show(v) : v)).join(', ')
        : (value ?? '');

    return (
        <Input
            id={id}
            value={text}
            onChange={(e) => {
                const raw = e.target.value;

                if (!list) return onChange(raw === '' ? undefined : raw);

                const items = raw
                    .split(',')
                    .map((x) => x.trim())
                    .filter(Boolean);

                const prev: readonly unknown[] = Array.isArray(value) ? value : [];

                onChange(
                    items.length
                        ? codec
                            ? items.map((x, i) => codec.parse(x, prev, i))
                            : items
                        : undefined
                );
            }}
        />
    );
}
