'use client';

import { useTranslations } from 'next-intl';

import { SaveFields } from './resolution/SaveFields';
import type { TargetingValue } from './SpellTargetingFields';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import type { SpellResolution } from '@/types/spells';

const resolutionOf = (kind: string): SpellResolution => {
    if (kind === 'save')
        return { kind, ability: 'dexterity', onSuccess: 'half' };

    if (kind === 'attack') return { kind };

    if (kind === 'systemTest') return { kind, test: '', onPass: 'none' };

    return { kind: 'auto' };
};

export function SpellResolutionFields({
    value,
    onChange,
    options,
    id,
}: {
    value: TargetingValue;
    onChange: (value: TargetingValue) => void;
    options: { value: string; label: string }[];
    id: (name: string) => string;
}) {
    const tp = useTranslations('spellEditor.power');

    const { resolution } = value;

    const setResolution = (next: SpellResolution) =>
        onChange({ ...value, resolution: next });

    return (
        <>
            <div className="col-span-2">
                <Label htmlFor={id('resolution')}>{tp('check')}</Label>
                <SelectField
                    id={id('resolution')}
                    value={resolution.kind}
                    onValueChange={(kind) => setResolution(resolutionOf(kind))}
                    placeholder={tp('check')}
                    options={options}
                />
            </div>
            {resolution.kind === 'attack' && (
                <SwitchField
                    id={id('attack-half-on-miss')}
                    className="col-span-2"
                    label={tp('halfOnMiss')}
                    checked={!!resolution.halfOnMiss}
                    onCheckedChange={(on) =>
                        setResolution(
                            on
                                ? { kind: 'attack', halfOnMiss: true }
                                : { kind: 'attack' }
                        )
                    }
                />
            )}
            {resolution.kind === 'save' && (
                <SaveFields
                    resolution={resolution}
                    onChange={setResolution}
                    id={id}
                />
            )}
        </>
    );
}
