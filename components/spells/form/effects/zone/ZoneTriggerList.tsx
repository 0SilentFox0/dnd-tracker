'use client';

import { useTranslations } from 'next-intl';

import type { ZoneExtrasEditorProps } from '../ZoneExtrasEditor';
import { ZoneTriggerEditor } from '../ZoneTriggerEditor';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    addRoundTrigger,
    asTrigger,
    MAX_ZONE_ROUNDS_TRIGGERS,
    nonEmpty,
    patchZone,
    replaceAt,
    type ZoneMoveTrigger,
    type ZoneRoundTrigger,
} from '@/lib/utils/spells/editor/zone-fields';

function RoundTriggers({ zone, onChange, path }: ZoneExtrasEditorProps) {
    const z = useTranslations('editors.spellEffects.zone');

    const rounds = zone.onRound ?? [];

    return (
        <>
            {rounds.map((entry, i) => (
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
                                        onRound: replaceAt(rounds, i, {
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
                                            rounds,
                                            i,
                                            asTrigger<ZoneRoundTrigger>(next, {
                                                round: entry.round,
                                            })
                                        )
                                    ),
                                })
                            )
                        }
                    />
                </div>
            ))}
            {rounds.length < MAX_ZONE_ROUNDS_TRIGGERS && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                        onChange(
                            patchZone(zone, {
                                onRound: addRoundTrigger(zone.onRound),
                            })
                        )
                    }
                >
                    {z('addOnRound')}
                </Button>
            )}
        </>
    );
}

export function ZoneTriggerList({
    zone,
    onChange,
    path,
}: ZoneExtrasEditorProps) {
    const z = useTranslations('editors.spellEffects.zone');

    const { onMove } = zone;

    return (
        <>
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
                            onMove: asTrigger<ZoneMoveTrigger>(next, {
                                perFeet: 5,
                            }),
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
            <RoundTriggers zone={zone} onChange={onChange} path={path} />
        </>
    );
}
