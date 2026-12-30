import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import type { CharacterSystemColumn } from '@/lib/constants/stat-columns';
import { useText } from '@/lib/i18n/react/use-text';
import {
    DEFAULT_LIMITS,
    type Range,
} from '@/lib/utils/rules/systems/limits';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import type { Race } from '@/types/content/races';
import type { Unit } from '@/types/content/units';

type NumericKey =
    | 'level'
    | 'armorClass'
    | 'maxHp'
    | 'speed'
    | 'initiative'
    | 'proficiencyBonus'
    | 'minTargets'
    | 'maxTargets';

/** `level` shows for every system: the battle setup reads it as the strength of a creature */
const NUMBER_FIELDS: Array<{
    key: NumericKey;
    /** Only for a system that owns this column */
    column?: CharacterSystemColumn;
    required?: boolean;
    min?: number;
    max?: number;
    /** Saved for an emptied field: left out of the PATCH, the old value would come back */
    emptyValue?: number;
}> = [
    { key: 'level', required: true },
    { key: 'armorClass', column: 'armorClass', required: true, min: 0 },
    { key: 'maxHp', required: true, min: 1 },
    { key: 'speed', column: 'speed', required: true, min: 0 },
    { key: 'initiative', column: 'initiative', emptyValue: 0 },
    { key: 'proficiencyBonus', column: 'level', min: 0, emptyValue: 2 },
    { key: 'minTargets', min: 1, emptyValue: 1 },
    { key: 'maxTargets', min: 1, emptyValue: 1 },
];

const GRID_SIZES = ['1', '2', '3', '4'] as const;

interface UnitBasicInfoProps {
    formData: Partial<Unit>;
    options: {
        races: Race[];
        systemDef?: RuleSystemDefinition;
        limits?: { unitLevel: Range };
    };
    onChange: (data: Partial<Unit>) => void;
}

export function UnitBasicInfo({
    formData,
    options: { races, systemDef, limits },
    onChange,
}: UnitBasicInfoProps) {
    const t = useTranslations('units.basic');

    const tg = useTranslations('gameTerms');

    const text = useText();

    const hpName = systemDef?.progression.hpLabel.prefix;

    const owned = systemDef && statColumnsOf(systemDef);

    const level = limits?.unitLevel ?? DEFAULT_LIMITS.unitLevel;

    const fields = NUMBER_FIELDS.filter(
        ({ column }) => !column || !owned || owned.has(column)
    ).map((field) => (field.key === 'level' ? { ...field, ...level } : field));

    return (
        <div className="ds-fields">
            <div>
                <Label htmlFor="name">{t('name')} *</Label>
                <Input
                    id="name"
                    value={formData.name || ''}
                    onChange={(e) => onChange({ name: e.target.value })}
                    required
                    maxLength={100}
                    placeholder={t('name')}
                />
            </div>

            <div>
                <Label htmlFor="race">{t('race')}</Label>
                <SelectField
                    id="race"
                    value={formData.raceId ?? ''}
                    onValueChange={(value) =>
                        onChange({ raceId: value || null })
                    }
                    placeholder={t('racePlaceholder')}
                    options={races.map((r) => ({ value: r.id, label: r.name }))}
                    allowNone
                    noneLabel={tg('ungrouped.race')}
                />
            </div>

            <div className="ds-fields ds-fields--num ds-span items-end">
                {fields.map((field) => (
                    <div key={field.key} className="flex flex-col justify-end">
                        <Label
                            htmlFor={field.key}
                            className="text-xs leading-tight"
                        >
                            {field.key === 'maxHp' && hpName
                                ? text(hpName)
                                : t(`fields.${field.key}`)}
                            {field.required && ' *'}
                        </Label>
                        <NumberInput
                            id={field.key}
                            value={formData[field.key]}
                            onChange={(value: number | undefined) =>
                                onChange({ [field.key]: value } as Partial<Unit>)
                            }
                            required={field.required}
                            emptyValue={field.emptyValue as number}
                            min={field.min}
                            max={field.max}
                            inputMode={
                                field.key === 'initiative' ? 'text' : 'numeric'
                            }
                        />
                    </div>
                ))}
                <div className="flex flex-col justify-end">
                    <Label htmlFor="gridSize" className="text-xs leading-tight">
                        {t('gridSize')}
                    </Label>
                    <SelectField
                        id="gridSize"
                        value={String(formData.gridSize ?? 1)}
                        onValueChange={(value) =>
                            onChange({ gridSize: Number(value) || 1 })
                        }
                        options={GRID_SIZES.map((value) => ({
                            value,
                            label: t(`gridSizes.${value}`),
                        }))}
                    />
                </div>
            </div>
        </div>
    );
}
