'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';
import { ScaleColumnSelect } from './ScaleColumnSelect';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import type { Flat } from '@/lib/utils/abilities/schema';

type Mode = 'number' | 'formula' | 'scale';

/** Taken on a change of mode when the old text does not fit the new one */
const DEFAULT_TEXT = '1';

const modeOf = (v: Flat | undefined): Mode =>
    typeof v === 'object' && v !== null
        ? 'formula' in v
            ? 'formula'
            : 'scale'
        : 'number';

export function FlatField({
    id,
    value,
    onChange,
    noScale,
}: FieldProps<Flat | undefined> & { noScale?: boolean }) {
    const t = useTranslations('abilities.fields');

    const { campaignId, classColumns: columns } = useAbilityEditor();

    const { variables } = useAbilityComposition(campaignId);

    const mode = modeOf(value);

    const [draft, setDraft] = useState<string | null>(null);

    const modes = [
        { value: 'number', label: t('modes.number') },
        { value: 'formula', label: t('modes.formula') },
        ...(columns && !noScale ? [{ value: 'scale', label: t('modes.scale') }] : []),
    ];

    const text =
        draft ??
        (value === undefined
            ? ''
            : typeof value === 'object'
              ? 'formula' in value
                  ? value.formula
                  : value.scale
              : String(value));

    const emit = (m: Mode, t: string) => {
        if (t.trim() === '') return onChange(undefined);

        if (m === 'formula') return onChange({ formula: t });

        const n = Number(t);

        // keep partial input like "-" on screen; emit only once it is a real number
        if (Number.isFinite(n)) onChange(n);
    };

    const switchMode = (next: Mode) => {
        if (next === 'scale')
            return onChange({ scale: columns?.[0]?.key ?? '' });

        const carried =
            mode !== 'scale' &&
            text.trim() !== '' &&
            (next === 'formula' || Number.isFinite(Number(text)));

        emit(next, carried ? text : DEFAULT_TEXT);
    };

    if (mode === 'scale' && !columns) {
        return (
            <p className="text-xs text-muted-foreground">
                <span>{t('classRefOutside')}</span> <code>[{text}]</code>
            </p>
        );
    }

    return (
        <div className="space-y-1">
            <div className="flex gap-1">
                <div className={columns ? 'w-32 shrink-0' : 'w-24 shrink-0'}>
                    <SelectField
                        aria-label={t('mode')}
                        value={mode}
                        options={modes}
                        onValueChange={(m) => {
                            setDraft(null);
                            switchMode(m as Mode);
                        }}
                    />
                </div>
                {mode === 'scale' ? (
                    <ScaleColumnSelect
                        id={id}
                        value={text}
                        onChange={(key) => onChange({ scale: key })}
                    />
                ) : (
                    <Input
                        id={id}
                        value={text}
                        onChange={(e) => {
                            setDraft(e.target.value);
                            emit(mode, e.target.value);
                        }}
                        onKeyDown={(e) => {
                            if (
                                e.key === 'Enter' &&
                                mode === 'number' &&
                                draft !== null &&
                                !Number.isFinite(Number(draft))
                            ) {
                                e.preventDefault();
                                setDraft(null);
                            }
                        }}
                        onBlur={() => setDraft(null)}
                    />
                )}
            </div>
            {mode === 'formula' && (
                <>
                    <p className="text-xs text-muted-foreground">
                        {t('variables', { list: variables.join(', ') })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {t('formulaDice')}
                    </p>
                </>
            )}
        </div>
    );
}
