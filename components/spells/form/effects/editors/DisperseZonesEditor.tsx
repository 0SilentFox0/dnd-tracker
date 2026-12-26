'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { AnchorField } from './AnchorField';
import { MapNumberField } from './MapNumberField';

import { useTranslator } from '@/lib/i18n/react/use-translator';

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
            <AnchorField
                id={`${path}.at`}
                label={f('at')}
                value={effect.at}
                onChange={(at) => onChange({ ...effect, at })}
            />
        </>
    );
}
