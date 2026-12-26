'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { WEATHER_CHOICES } from '@/lib/utils/spells/model/fields/map-effects';

export function SetWeatherEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'setWeather'>) {
    const t = useTranslator('editors');

    return (
        <div className="col-span-6 min-w-0 space-y-1">
            <Label
                htmlFor={`${path}.weather`}
                className="text-xs text-muted-foreground"
            >
                {t('spellEffects.fields.setWeather.weather')}
            </Label>
            <SelectField
                id={`${path}.weather`}
                value={effect.weather}
                options={WEATHER_CHOICES.map((value) => ({
                    value,
                    label: t(`spellEffects.options.weather.${value}`),
                }))}
                onValueChange={(weather) =>
                    onChange({
                        ...effect,
                        weather: weather as (typeof WEATHER_CHOICES)[number],
                    })
                }
            />
        </div>
    );
}
