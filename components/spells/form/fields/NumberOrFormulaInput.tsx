'use client';

import { DraftInput } from '@/components/ui/draft-input';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';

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

    const isFormula = typeof value === 'object';

    const number = {
        id,
        min,
        max,
        step,
        placeholder,
        value: isFormula ? undefined : value,
        className: 'w-24',
    };

    return (
        <div className="space-y-1">
            <div className="flex gap-1">
                <div className="w-24 shrink-0">
                    <SelectField
                        aria-label={t('abilities.fields.mode')}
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
                        onValueChange={(mode) =>
                            onChange(
                                mode === 'formula'
                                    ? { formula: String(value ?? min) }
                                    : optional
                                      ? undefined
                                      : min
                            )
                        }
                    />
                </div>
                {isFormula ? (
                    <DraftInput
                        id={id}
                        value={value.formula}
                        onChange={(formula) => {
                            if (formula.trim() !== '') onChange({ formula });
                            else if (optional) onChange(undefined);
                        }}
                    />
                ) : optional ? (
                    <NumberInput {...number} onChange={onChange} />
                ) : (
                    <NumberInput
                        {...number}
                        emptyValue={number.value ?? min}
                        onChange={onChange}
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
