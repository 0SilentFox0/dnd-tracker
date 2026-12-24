'use client';

import { useTranslations } from 'next-intl';

import { ZoneBarrierFields } from './zone/ZoneBarrierFields';
import { ZoneMoveFields } from './zone/ZoneMoveFields';
import { ZoneToggle } from './zone/ZoneToggle';
import { ZoneTriggerList } from './zone/ZoneTriggerList';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    patchZone,
    setZoneExpires,
    setZoneLight,
    ZONE_LIGHT_OPTIONS,
    zoneLight,
} from '@/lib/utils/spells/editor/zone-fields';
import type { SpellZone } from '@/lib/utils/spells/model/schema';

export interface ZoneExtrasEditorProps {
    zone: SpellZone;
    onChange: (zone: SpellZone) => void;
    path: string;
}

export function ZoneExtrasEditor({
    zone,
    onChange,
    path,
}: ZoneExtrasEditorProps) {
    const z = useTranslations('editors.spellEffects.zone');

    return (
        <div className="ds-span space-y-2">
            <ZoneToggle
                id={`${path}.expires`}
                checked={zone.rounds !== undefined}
                label={z('expires')}
                onChange={(on) => onChange(setZoneExpires(zone, on))}
            />
            <div>
                <Label htmlFor={`${path}.light`}>{z('light')}</Label>
                <SelectField
                    id={`${path}.light`}
                    value={zoneLight(zone)}
                    options={ZONE_LIGHT_OPTIONS.map((value) => ({
                        value,
                        label: z(`lightOptions.${value}`),
                    }))}
                    onValueChange={(light) =>
                        onChange(
                            setZoneLight(
                                zone,
                                light as (typeof ZONE_LIGHT_OPTIONS)[number]
                            )
                        )
                    }
                />
            </div>
            <ZoneMoveFields zone={zone} onChange={onChange} path={path} />
            <ZoneBarrierFields zone={zone} onChange={onChange} path={path} />
            <ZoneToggle
                id={`${path}.hidden`}
                checked={!!zone.hidden}
                label={z('hidden')}
                onChange={(on) =>
                    onChange(patchZone(zone, { hidden: on ? true : undefined }))
                }
            />
            <ZoneToggle
                id={`${path}.consumeOnFire`}
                checked={!!zone.consumeOnFire}
                label={z('consumeOnFire')}
                onChange={(on) =>
                    onChange(
                        patchZone(zone, {
                            consumeOnFire: on ? true : undefined,
                        })
                    )
                }
            />
            <ZoneToggle
                id={`${path}.sustainable`}
                checked={!!zone.sustainable}
                label={z('sustainable')}
                onChange={(on) =>
                    onChange(
                        patchZone(zone, { sustainable: on ? true : undefined })
                    )
                }
            />
            <ZoneToggle
                id={`${path}.suppress`}
                checked={zone.suppress === 'magic'}
                label={z('suppress')}
                onChange={(on) =>
                    onChange(
                        patchZone(zone, { suppress: on ? 'magic' : undefined })
                    )
                }
            />
            <ZoneTriggerList zone={zone} onChange={onChange} path={path} />
        </div>
    );
}
