'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { Input } from '@/components/ui/input';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import type { CastValue } from '@/lib/utils/abilities/schema/cast-value';

const textOf = (v: CastValue | undefined): string =>
    v === undefined ? '' : typeof v === 'number' ? String(v) : v.cast;

export function CastValueField({
    id,
    value,
    onChange,
}: FieldProps<CastValue | undefined>) {
    const t = useTranslations('abilities.fields');

    const tEditor = useTranslations('abilityEditor.fields');

    const { campaignId } = useAbilityEditor();

    const { variables } = useAbilityComposition(campaignId);

    const [draft, setDraft] = useState<string | null>(null);

    const emit = (raw: string) => {
        const text = raw.trim();

        if (text === '') return onChange(undefined);

        const n = Number(text);

        if (Number.isFinite(n)) return onChange(n);

        if (/^-?\d*\.?$/.test(text)) return;

        onChange({ cast: text });
    };

    return (
        <div className="space-y-1">
            <Input
                id={id}
                value={draft ?? textOf(value)}
                onChange={(e) => {
                    setDraft(e.target.value);
                    emit(e.target.value);
                }}
                onBlur={() => setDraft(null)}
            />
            <p className="text-xs text-muted-foreground">
                {tEditor('castValueHint', { list: [...variables, 'sl'].join(', ') })}
            </p>
        </div>
    );
}
