'use client';

import { useTranslations } from 'next-intl';

import type { ZoneExtrasEditorProps } from '../ZoneExtrasEditor';
import { ZoneToggle } from './ZoneToggle';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    DEFAULT_MOVE,
    setZoneMove,
    ZONE_MOVE_BY,
    type ZoneMove,
} from '@/lib/utils/spells/editor/zone-fields';

export function ZoneMoveFields({
    zone,
    onChange,
    path,
}: ZoneExtrasEditorProps) {
    const z = useTranslations('editors.spellEffects.zone');

    const { move } = zone;

    const setMove = (next?: ZoneMove) => onChange(setZoneMove(zone, next));

    return (
        <>
            <ZoneToggle
                id={`${path}.move`}
                checked={!!move}
                label={z('move')}
                onChange={(on) => setMove(on ? DEFAULT_MOVE : undefined)}
            />
            {move && (
                <div className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
                    <div>
                        <Label htmlFor={`${path}.move.feet`}>
                            {z('moveFeet')}
                        </Label>
                        <BoundedNumberInput
                            id={`${path}.move.feet`}
                            min={5}
                            max={120}
                            value={move.feet}
                            onCommit={(feet) => setMove({ ...move, feet })}
                        />
                    </div>
                    <div>
                        <Label htmlFor={`${path}.move.by`}>{z('moveBy')}</Label>
                        <SelectField
                            id={`${path}.move.by`}
                            value={move.by}
                            options={ZONE_MOVE_BY.map((by) => ({
                                value: by,
                                label: z(`moveByOptions.${by}`),
                            }))}
                            onValueChange={(by) =>
                                setMove({ ...move, by: by as typeof move.by })
                            }
                        />
                    </div>
                    <ZoneToggle
                        id={`${path}.move.carry`}
                        checked={!!move.carry}
                        label={z('moveCarry')}
                        onChange={(on) => {
                            const { carry: _c, ...rest } = move;

                            setMove(on ? { ...rest, carry: true } : rest);
                        }}
                    />
                </div>
            )}
        </>
    );
}
