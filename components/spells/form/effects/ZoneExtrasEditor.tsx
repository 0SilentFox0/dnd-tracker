'use client';

import { ZoneTriggerEditor } from './ZoneTriggerEditor';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    addRoundTrigger,
    asTrigger,
    barrierTags,
    barrierWhoKind,
    DEFAULT_BARRIER,
    DEFAULT_MOVE,
    MAX_ZONE_ROUNDS_TRIGGERS,
    nonEmpty,
    patchZone,
    replaceAt,
    setBarrierWho,
    setZoneBarrier,
    setZoneExpires,
    setZoneLight,
    setZoneMove,
    ZONE_BARRIER_BLOCKS,
    ZONE_BARRIER_WHO,
    ZONE_LIGHT_OPTIONS,
    ZONE_MOVE_BY,
    zoneLight,
    type ZoneMoveTrigger,
    type ZoneRoundTrigger,
} from '@/lib/utils/spells/editor/zone-fields';
import type { SpellZone } from '@/lib/utils/spells/model/schema';

interface ZoneExtrasEditorProps {
    zone: SpellZone;
    onChange: (zone: SpellZone) => void;
    path: string;
}

function Toggle({
    id,
    checked,
    label,
    onChange,
}: {
    id: string;
    checked: boolean;
    label: string;
    onChange: (on: boolean) => void;
}) {
    return (
        <div className="col-span-6 flex items-center gap-2">
            <Switch id={id} checked={checked} onCheckedChange={onChange} />
            <Label htmlFor={id}>{label}</Label>
        </div>
    );
}

export function ZoneExtrasEditor({
    zone,
    onChange,
    path,
}: ZoneExtrasEditorProps) {
    const t = useTranslator('editors');

    const z = (key: string) => t(`spellEffects.zone.${key}`);

    const { move, barrier, onMove, onRound } = zone;

    return (
        <div className="ds-span space-y-2">
            <Toggle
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
            <Toggle
                id={`${path}.move`}
                checked={!!move}
                label={z('move')}
                onChange={(on) =>
                    onChange(setZoneMove(zone, on ? DEFAULT_MOVE : undefined))
                }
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
                            onCommit={(feet) =>
                                onChange(setZoneMove(zone, { ...move, feet }))
                            }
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
                                onChange(
                                    setZoneMove(zone, {
                                        ...move,
                                        by: by as typeof move.by,
                                    })
                                )
                            }
                        />
                    </div>
                    <Toggle
                        id={`${path}.move.carry`}
                        checked={!!move.carry}
                        label={z('moveCarry')}
                        onChange={(on) => {
                            const { carry: _c, ...rest } = move;

                            onChange(
                                setZoneMove(
                                    zone,
                                    on ? { ...rest, carry: true } : rest
                                )
                            );
                        }}
                    />
                </div>
            )}
            <Toggle
                id={`${path}.barrier`}
                checked={!!barrier}
                label={z('barrier')}
                onChange={(on) =>
                    onChange(
                        setZoneBarrier(zone, on ? DEFAULT_BARRIER : undefined)
                    )
                }
            />
            {barrier && (
                <div className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
                    <div>
                        <Label htmlFor={`${path}.barrier.blocks`}>
                            {z('barrierBlocks')}
                        </Label>
                        <SelectField
                            id={`${path}.barrier.blocks`}
                            value={barrier.blocks}
                            options={ZONE_BARRIER_BLOCKS.map((b) => ({
                                value: b,
                                label: z(`barrierBlocksOptions.${b}`),
                            }))}
                            onValueChange={(blocks) =>
                                onChange(
                                    setZoneBarrier(zone, {
                                        ...barrier,
                                        blocks: blocks as typeof barrier.blocks,
                                    })
                                )
                            }
                        />
                    </div>
                    <div>
                        <Label htmlFor={`${path}.barrier.who`}>
                            {z('barrierWho')}
                        </Label>
                        <SelectField
                            id={`${path}.barrier.who`}
                            value={barrierWhoKind(barrier)}
                            options={ZONE_BARRIER_WHO.map((w) => ({
                                value: w,
                                label: z(`barrierWhoOptions.${w}`),
                            }))}
                            onValueChange={(who) =>
                                onChange(
                                    setZoneBarrier(
                                        zone,
                                        setBarrierWho(
                                            barrier,
                                            who as (typeof ZONE_BARRIER_WHO)[number]
                                        )
                                    )
                                )
                            }
                        />
                    </div>
                    {typeof barrier.who !== 'string' && (
                        <div className="col-span-2">
                            <Label htmlFor={`${path}.barrier.tags`}>
                                {z('barrierTags')}
                            </Label>
                            <CommaListInput
                                id={`${path}.barrier.tags`}
                                value={barrierTags(barrier)}
                                onChange={(tags) =>
                                    onChange(
                                        setZoneBarrier(
                                            zone,
                                            setBarrierWho(barrier, 'tags', tags)
                                        )
                                    )
                                }
                            />
                        </div>
                    )}
                </div>
            )}
            <Toggle
                id={`${path}.hidden`}
                checked={!!zone.hidden}
                label={z('hidden')}
                onChange={(on) =>
                    onChange(patchZone(zone, { hidden: on ? true : undefined }))
                }
            />
            <Toggle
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
            <Toggle
                id={`${path}.sustainable`}
                checked={!!zone.sustainable}
                label={z('sustainable')}
                onChange={(on) =>
                    onChange(
                        patchZone(zone, { sustainable: on ? true : undefined })
                    )
                }
            />
            <Toggle
                id={`${path}.suppress`}
                checked={zone.suppress === 'magic'}
                label={z('suppress')}
                onChange={(on) =>
                    onChange(
                        patchZone(zone, { suppress: on ? 'magic' : undefined })
                    )
                }
            />
            <ZoneTriggerEditor
                value={zone.onTurnEnd}
                path={`${path}.onTurnEnd`}
                label={z('onTurnEnd')}
                onChange={(onTurnEnd) =>
                    onChange(patchZone(zone, { onTurnEnd }))
                }
            />
            <ZoneTriggerEditor
                value={onMove}
                path={`${path}.onMove`}
                label={z('onMove')}
                onChange={(next) =>
                    onChange(
                        patchZone(zone, {
                            onMove: asTrigger<ZoneMoveTrigger>(
                                next,
                                { perFeet: 5 }
                            ),
                        })
                    )
                }
            />
            {onMove && (
                <div>
                    <Label htmlFor={`${path}.onMove.perFeet`}>
                        {z('onMovePerFeet')}
                    </Label>
                    <BoundedNumberInput
                        id={`${path}.onMove.perFeet`}
                        min={5}
                        max={30}
                        value={onMove.perFeet}
                        onCommit={(perFeet) =>
                            onChange(
                                patchZone(zone, {
                                    onMove: { ...onMove, perFeet },
                                })
                            )
                        }
                    />
                </div>
            )}
            {(onRound ?? []).map((entry, i) => (
                <div key={i} className="space-y-1">
                    <div>
                        <Label htmlFor={`${path}.onRound.${i}.round`}>
                            {z('onRoundNumber')}
                        </Label>
                        <BoundedNumberInput
                            id={`${path}.onRound.${i}.round`}
                            min={1}
                            max={20}
                            value={entry.round}
                            onCommit={(round) =>
                                onChange(
                                    patchZone(zone, {
                                        onRound: replaceAt(onRound ?? [], i, {
                                            ...entry,
                                            round,
                                        }),
                                    })
                                )
                            }
                        />
                    </div>
                    <ZoneTriggerEditor
                        value={entry}
                        path={`${path}.onRound.${i}`}
                        label={z('onRound')}
                        onChange={(next) =>
                            onChange(
                                patchZone(zone, {
                                    onRound: nonEmpty(
                                        replaceAt(
                                            onRound ?? [],
                                            i,
                                            asTrigger<ZoneRoundTrigger>(
                                                next,
                                                { round: entry.round }
                                            )
                                        )
                                    ),
                                })
                            )
                        }
                    />
                </div>
            ))}
            {(onRound?.length ?? 0) < MAX_ZONE_ROUNDS_TRIGGERS && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                        onChange(
                            patchZone(zone, { onRound: addRoundTrigger(onRound) })
                        )
                    }
                >
                    {z('addOnRound')}
                </Button>
            )}
        </div>
    );
}
