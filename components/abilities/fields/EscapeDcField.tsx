'use client';

import { useTranslations } from 'next-intl';

import type { FieldProps } from './FieldRenderer';

import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';

const DEFAULT_FIXED_DC = 12;

type Mode = 'none' | 'caster' | 'fixed';

const modeOf = (value: true | number | undefined): Mode =>
    value === undefined ? 'none' : value === true ? 'caster' : 'fixed';

export function EscapeDcField({
    id,
    value,
    onChange,
}: FieldProps<true | number | undefined>) {
    const t = useTranslations('abilityEditor.fields');

    const mode = modeOf(value);

    const pick = (next: string) =>
        onChange(
            next === 'caster'
                ? true
                : next === 'fixed'
                  ? DEFAULT_FIXED_DC
                  : undefined
        );

    return (
        <div className="flex gap-2">
            <SelectField
                id={id}
                value={mode}
                options={[
                    { value: 'none', label: '—' },
                    { value: 'caster', label: t('escapeDcCaster') },
                    { value: 'fixed', label: t('escapeDcFixed') },
                ]}
                onValueChange={pick}
            />
            {typeof value === 'number' && (
                <Input
                    type="number"
                    min={5}
                    max={30}
                    aria-label={t('escapeDcFixed')}
                    value={value}
                    onChange={(e) =>
                        onChange(
                            e.target.value === ''
                                ? DEFAULT_FIXED_DC
                                : Number(e.target.value)
                        )
                    }
                />
            )}
        </div>
    );
}
