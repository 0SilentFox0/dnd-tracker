'use client';

import { useState } from 'react';

import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { clamp } from '@/lib/utils/common/clamp';

type Value = number | { formula: string };

interface NumberOrFormulaInputProps {
    id: string;
    value: Value | undefined;
    bounds: { min: number; max: number; step?: number };
    onChange: (value: Value | undefined) => void;
    variables: string[];
    optional?: boolean;
    placeholder?: string;
}

export function NumberOrFormulaInput({
    id,
    value,
    bounds,
    onChange,
    variables,
    optional = false,
    placeholder,
}: NumberOrFormulaInputProps) {
    const { min, max, step } = bounds;

    const t = useTranslator();

    const [draft, setDraft] = useState<string | null>(null);

    const isFormula = typeof value === 'object';

    const commitNumber = () => {
        if (draft === null) return;

        setDraft(null);

        const n = parseInt(draft);

        if (Number.isFinite(n)) onChange(clamp(n, min, max));
        else if (optional) onChange(undefined);
    };

    return (
        <div className="space-y-1">
            <div className="flex gap-1">
                <div className="w-24 shrink-0">
                    <SelectField
                        value={isFormula ? 'formula' : 'number'}
                        options={[
                            {
                                value: 'number',
                                label: t('abilities.fields.modes.number'),
                            },
                            {
                                value: 'formula',
                                label: t('abilities.fields.modes.formula'),
                            },
                        ]}
                        onValueChange={(mode) => {
                            setDraft(null);
                            onChange(
                                mode === 'formula'
                                    ? { formula: String(value ?? min) }
                                    : optional
                                      ? undefined
                                      : min
                            );
                        }}
                    />
                </div>
                {isFormula ? (
                    <Input
                        id={id}
                        value={value.formula}
                        onChange={(e) => {
                            if (e.target.value.trim() !== '')
                                onChange({ formula: e.target.value });
                            else if (optional) onChange(undefined);
                        }}
                    />
                ) : (
                    <Input
                        id={id}
                        type="number"
                        min={min}
                        max={max}
                        step={step}
                        placeholder={placeholder}
                        value={draft ?? value ?? ''}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={commitNumber}
                        className="w-24"
                    />
                )}
            </div>
            {isFormula && (
                <p className="text-xs text-muted-foreground">
                    {t('spellEditor.power.formulaHint', {
                        list: variables.join(', '),
                    })}
                </p>
            )}
        </div>
    );
}
