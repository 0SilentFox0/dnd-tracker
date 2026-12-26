'use client';

import { useTranslations } from 'next-intl';

import { labelOptions } from '../label-options';
import type { SaveFieldsProps } from './SaveFields';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { setSaveExtra } from '@/lib/utils/spells/editor/target-filter';

const maxAmount = (unit: string) => (unit === 'hours' ? 24 : 600);

export function SaveImmunityFields({
    resolution,
    onChange,
    id,
}: SaveFieldsProps) {
    const t = useTranslator();

    const tp = useTranslations('spellEditor.power');

    const immunity = resolution.immunityAfterSave;

    const unit = immunity?.hours !== undefined ? 'hours' : 'rounds';

    const amount = immunity?.hours ?? immunity?.rounds ?? 1;

    const setImmunity = (next: typeof immunity) =>
        onChange(setSaveExtra(resolution, { immunityAfterSave: next }));

    return (
        <div className="col-span-2 flex flex-wrap items-center gap-2">
            <SwitchField
                id={id('save-immunity')}
                label={tp('saveImmunity')}
                checked={!!immunity}
                onCheckedChange={(on) =>
                    setImmunity(on ? { hours: 24 } : undefined)
                }
            />
            {immunity && (
                <>
                    <BoundedNumberInput
                        id={id('save-immunity-amount')}
                        min={1}
                        max={maxAmount(unit)}
                        value={amount}
                        onCommit={(n) => setImmunity({ [unit]: n })}
                        className="w-20"
                    />
                    <SelectField
                        id={id('save-immunity-unit')}
                        value={unit}
                        onValueChange={(u) =>
                            setImmunity({
                                [u]: Math.min(amount, maxAmount(u)),
                            })
                        }
                        options={labelOptions(
                            t,
                            ['rounds', 'hours'],
                            'spellEditor.power.immunityUnits'
                        )}
                    />
                </>
            )}
        </div>
    );
}
