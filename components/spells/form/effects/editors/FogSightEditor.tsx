'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { MapNumberField } from './MapNumberField';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    pruneEmpty,
    type SpellOnlyEffect,
} from '@/lib/utils/spells/editor/spell-only';

const ANCHORS = ['aim', 'caster', 'target'] as const;

const MOVE_BY = ['action', 'bonusAction'] as const;

type Sight = SpellOnlyEffect<'revealFog'> | SpellOnlyEffect<'remoteSensor'>;

type Props =
    | SpellOnlyEditorProps<'revealFog'>
    | SpellOnlyEditorProps<'remoteSensor'>;

export function FogSightEditor(props: Props) {
    const t = useTranslator('editors');

    const { effect, path } = props;

    const kind = effect.kind;

    const f = (key: string) => t(`spellEffects.fields.${kind}.${key}`);

    const change = (next: Record<string, unknown>) =>
        (props.onChange as (e: Sight) => void)(
            pruneEmpty({ ...effect, ...next }) as Sight
        );

    const sensor = effect.kind === 'remoteSensor' ? effect : undefined;

    const move = sensor?.move;

    return (
        <>
            <MapNumberField
                id={`${path}.radiusFeet`}
                label={f('radiusFeet')}
                bounds="range"
                optional={kind === 'remoteSensor'}
                value={effect.radiusFeet}
                onChange={(radiusFeet) => change({ radiusFeet })}
            />
            <MapNumberField
                id={`${path}.rounds`}
                label={f('rounds')}
                bounds="zoneRounds"
                value={effect.rounds}
                onChange={(rounds) =>
                    rounds !== undefined && change({ rounds })
                }
            />
            <div className="col-span-3 min-w-0 space-y-1">
                <Label
                    htmlFor={`${path}.at`}
                    className="text-xs text-muted-foreground"
                >
                    {f('at')}
                </Label>
                <SelectField
                    id={`${path}.at`}
                    value={effect.at}
                    options={ANCHORS.map((value) => ({
                        value,
                        label: t(`spellEffects.options.at.${value}`),
                    }))}
                    onValueChange={(at) =>
                        change({ at: at as (typeof ANCHORS)[number] })
                    }
                />
            </div>
            {sensor && (
                <>
                    <div className="col-span-6 flex items-center gap-2">
                        <Switch
                            id={`${path}.move`}
                            checked={sensor.move !== undefined}
                            onCheckedChange={(on) =>
                                change({
                                    move: on
                                        ? { feet: 30, by: 'bonusAction' }
                                        : undefined,
                                })
                            }
                        />
                        <Label htmlFor={`${path}.move`}>{f('move')}</Label>
                    </div>
                    {move && (
                        <>
                            <MapNumberField
                                id={`${path}.move.feet`}
                                label={f('moveFeet')}
                                bounds="range"
                                value={move.feet}
                                onChange={(feet) =>
                                    feet !== undefined &&
                                    change({
                                        move: { ...move, feet },
                                    })
                                }
                            />
                            <div className="col-span-3 min-w-0 space-y-1">
                                <Label
                                    htmlFor={`${path}.move.by`}
                                    className="text-xs text-muted-foreground"
                                >
                                    {f('moveBy')}
                                </Label>
                                <SelectField
                                    id={`${path}.move.by`}
                                    value={move.by}
                                    options={MOVE_BY.map((value) => ({
                                        value,
                                        label: t(
                                            `spellEffects.options.moveBy.${value}`
                                        ),
                                    }))}
                                    onValueChange={(by) =>
                                        change({
                                            move: {
                                                ...move,
                                                by: by as (typeof MOVE_BY)[number],
                                            },
                                        })
                                    }
                                />
                            </div>
                        </>
                    )}
                </>
            )}
        </>
    );
}
