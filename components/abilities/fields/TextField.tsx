'use client';

import type { FieldProps } from './FieldRenderer';

import { DraftInput } from '@/components/ui/draft-input';
import { Input } from '@/components/ui/input';
import { parseCommaList } from '@/lib/utils/common/format/text';

export function TextField({
    id,
    value,
    onChange,
    meta,
}: FieldProps<string | unknown[] | undefined>) {
    if (meta.input !== 'strings')
        return (
            <Input
                id={id}
                value={(value as string | undefined) ?? ''}
                onChange={(e) => onChange(e.target.value || undefined)}
            />
        );

    const codec = meta.listCodec;

    const list: readonly unknown[] = Array.isArray(value) ? value : [];

    return (
        <DraftInput
            id={id}
            value={list.map((v) => (codec ? codec.show(v) : v)).join(', ')}
            onChange={(text) => {
                const items = parseCommaList(text);

                onChange(
                    items.length
                        ? codec
                            ? items.map((x, i) => codec.parse(x, list, i))
                            : items
                        : undefined
                );
            }}
        />
    );
}
