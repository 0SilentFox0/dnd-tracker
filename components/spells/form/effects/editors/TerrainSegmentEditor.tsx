'use client';

import { useTranslations } from 'next-intl';

import { MultiSelectField } from '@/components/abilities/fields/MultiSelectField';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DAMAGE_ELEMENT_OPTIONS } from '@/lib/constants/battle/damage';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    SEGMENT_TYPE_KEYS,
    setSegmentTypes,
    type TerrainSegment,
    } from '@/lib/utils/spells/editor/zone-fields';

interface TerrainSegmentEditorProps {
    segment: TerrainSegment;
    path: string;
    onChange: (segment: TerrainSegment) => void;
}

export function TerrainSegmentEditor({
    segment,
    path,
    onChange,
}: TerrainSegmentEditorProps) {
    const t = useTranslator('editors');

    const tDamage = useTranslations('gameTerms.damageTypes');

    const f = (key: string) => t(`spellEffects.fields.createTerrain.${key}`);

    const options = DAMAGE_ELEMENT_OPTIONS.map(({ value }) => ({
        value,
        label: tDamage(value),
    }));

    return (
        <div className="col-span-6 space-y-2 rounded-lg border border-dashed p-2">
            <div className="grid grid-cols-3 gap-2 [&>*]:min-w-0">
                <div>
                    <Label htmlFor={`${path}.feet`}>{f('segmentFeet')}</Label>
                    <BoundedNumberInput
                        id={`${path}.feet`}
                        min={1}
                        max={60}
                        value={segment.feet}
                        onCommit={(feet) => onChange({ ...segment, feet })}
                    />
                </div>
                <div>
                    <Label htmlFor={`${path}.ac`}>{f('segmentAc')}</Label>
                    <BoundedNumberInput
                        id={`${path}.ac`}
                        min={1}
                        max={30}
                        value={segment.ac}
                        onCommit={(ac) => onChange({ ...segment, ac })}
                    />
                </div>
                <div>
                    <Label htmlFor={`${path}.hp`}>{f('segmentHp')}</Label>
                    <Input
                        id={`${path}.hp`}
                        value={segment.hp.formula}
                        onChange={(e) =>
                            onChange({
                                ...segment,
                                hp: { formula: e.target.value },
                            })
                        }
                    />
                </div>
            </div>
            {SEGMENT_TYPE_KEYS.map((key) => (
                <div key={key}>
                    <Label htmlFor={`${path}.${key}`}>
                        {f(`segmentTypes.${key}`)}
                    </Label>
                    <MultiSelectField
                        id={`${path}.${key}`}
                        value={
                            Array.isArray(segment[key])
                                ? segment[key]
                                : undefined
                        }
                        meta={{
                            name: key,
                            label: f(`segmentTypes.${key}`),
                            input: 'multiselect',
                            options,
                        }}
                        onChange={(next) =>
                            onChange(
                                setSegmentTypes(
                                    segment,
                                    key,
                                    next === 'all'
                                        ? options.map((o) => o.value)
                                        : next
                                )
                            )
                        }
                    />
                </div>
            ))}
        </div>
    );
}
