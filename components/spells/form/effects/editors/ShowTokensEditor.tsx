'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { MapNumberField } from './MapNumberField';

import { SpellTargetFilterFields } from '@/components/spells/form/fields/SpellTargetFilterFields';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';

const ANCHORS = ['aim', 'caster', 'target'] as const;

export function ShowTokensEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'showTokens'>) {
    const t = useTranslator('editors');

    const f = (key: string) => t(`spellEffects.fields.showTokens.${key}`);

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
            <MapNumberField
                id={`${path}.rounds`}
                label={f('rounds')}
                bounds="zoneRounds"
                value={effect.rounds}
                onChange={(rounds) =>
                    rounds !== undefined && onChange({ ...effect, rounds })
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
                        onChange({ ...effect, at: at as (typeof ANCHORS)[number] })
                    }
                />
            </div>
            <div className="col-span-6">
                <SpellTargetFilterFields
                    listsOnly
                    idPrefix={`${path}-filter`}
                    value={effect.filter}
                    onChange={(filter) =>
                        onChange(pruneEmpty({ ...effect, filter }))
                    }
                />
            </div>
        </>
    );
}
