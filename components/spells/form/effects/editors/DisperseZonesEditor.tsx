'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { MapNumberField } from './MapNumberField';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';

const ANCHORS = ['aim', 'caster', 'target'] as const;

export function DisperseZonesEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'disperseZones'>) {
    const t = useTranslator('editors');

    const f = (key: string) => t(`spellEffects.fields.disperseZones.${key}`);

    return (
        <>
            <MapNumberField
                id={`${path}.radiusFeet`}
                label={f('radiusFeet')}
                bounds="range"
                value={effect.radiusFeet}
                onChange={(radiusFeet) =>
                    radiusFeet !== undefined &&
                    onChange({ ...effect, radiusFeet })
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
                        onChange({
                            ...effect,
                            at: at as (typeof ANCHORS)[number],
                        })
                    }
                />
            </div>
        </>
    );
}
