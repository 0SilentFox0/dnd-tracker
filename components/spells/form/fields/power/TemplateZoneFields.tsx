'use client';

import { useTranslations } from 'next-intl';

import { NumberOrFormulaInput } from '../NumberOrFormulaInput';

import { ZoneExtrasEditor } from '@/components/spells/form/effects/ZoneExtrasEditor';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
    type SpellZone,
    TARGETING_BOUNDS,
} from '@/lib/utils/spells/model/schema';

interface TemplateZoneFieldsProps {
    zone: SpellZone | undefined;
    onChange: (zone: SpellZone | undefined) => void;
    variables: string[];
}

export function TemplateZoneFields({
    zone,
    onChange,
    variables,
}: TemplateZoneFieldsProps) {
    const tp = useTranslations('spellEditor.power');

    return (
        <>
            <div className="ds-span flex items-center gap-2">
                <Switch
                    id="zone-on"
                    checked={!!zone}
                    onCheckedChange={(on) =>
                        onChange(on ? { rounds: 3 } : undefined)
                    }
                />
                <Label htmlFor="zone-on">{tp('zone')}</Label>
            </div>
            {zone && (
                <>
                    {zone.rounds !== undefined && (
                        <div>
                            <Label htmlFor="zone-rounds">
                                {tp('zoneRounds')}
                            </Label>
                            <NumberOrFormulaInput
                                id="zone-rounds"
                                bounds={{
                                    min: TARGETING_BOUNDS.zoneRounds[0],
                                    max: TARGETING_BOUNDS.zoneRounds[1],
                                }}
                                value={zone.rounds}
                                variables={variables}
                                onChange={(v) =>
                                    v !== undefined &&
                                    onChange({ ...zone, rounds: v })
                                }
                            />
                        </div>
                    )}
                    <div>
                        <Label htmlFor="zone-label">{tp('zoneLabel')}</Label>
                        <Input
                            id="zone-label"
                            maxLength={60}
                            value={zone.label ?? ''}
                            onChange={(e) =>
                                onChange({
                                    ...zone,
                                    label: e.target.value || undefined,
                                })
                            }
                        />
                    </div>
                    <ZoneExtrasEditor
                        zone={zone}
                        path="targeting.zone"
                        onChange={onChange}
                    />
                </>
            )}
        </>
    );
}
