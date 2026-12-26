'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { AnchorField } from './AnchorField';
import { MapNumberField } from './MapNumberField';

import { SpellTargetFilterFields } from '@/components/spells/form/fields/SpellTargetFilterFields';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';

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
            <AnchorField
                id={`${path}.at`}
                label={f('at')}
                value={effect.at}
                onChange={(at) => onChange({ ...effect, at })}
            />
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
