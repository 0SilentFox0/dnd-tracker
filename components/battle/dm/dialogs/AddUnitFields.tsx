import { useTranslations } from 'next-intl';

import { LabeledField } from './LabeledField';

import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { UNIT_QUANTITY as QUANTITY } from '@/lib/constants/battle/units';
import type { useAddParticipantForm } from '@/lib/hooks/battle';

export function AddUnitFields({
    picker,
    quantity,
}: {
    picker: ReturnType<typeof useAddParticipantForm>['picker'];
    quantity: { value: number; set: (value: number) => void };
}) {
    const t = useTranslations('battleDm.addParticipant');

    return (
        <>
            <LabeledField label={t('race')}>
                {(label) => (
                    <SelectField
                        aria-label={label}
                        triggerClassName="w-full"
                        value={picker.raceKey}
                        onValueChange={picker.selectRace}
                        placeholder={t('pickRace')}
                        options={picker.raceOptions.map((r) => ({
                            value: r.key,
                            label: `${r.label} (${r.count})`,
                        }))}
                    />
                )}
            </LabeledField>
            <LabeledField label={t('unit')}>
                {(label) => (
                    <SelectField
                        aria-label={label}
                        triggerClassName="w-full"
                        value={picker.unitId}
                        onValueChange={picker.setUnitId}
                        disabled={!picker.raceKey}
                        placeholder={
                            picker.raceKey ? t('pickUnit') : t('pickRaceFirst')
                        }
                        groups={picker.tiers.map((tier) => ({
                            label: t('level', { level: tier.level }),
                            options: tier.units.map((u) => ({
                                value: u.id,
                                label: u.name,
                            })),
                        }))}
                    />
                )}
            </LabeledField>
            <LabeledField label={t('quantity')}>
                {(label) => (
                    <NumberInput
                        aria-label={label}
                        min={QUANTITY.min}
                        max={QUANTITY.max}
                        emptyValue={QUANTITY.min}
                        value={quantity.value}
                        onChange={quantity.set}
                    />
                )}
            </LabeledField>
        </>
    );
}
