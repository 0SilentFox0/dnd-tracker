'use client';

import { useTranslations } from 'next-intl';

import type { ActionFormProps } from './types';

import { HudToggleChip } from '@/components/hud';
import { WEATHER_KINDS } from '@/lib/constants/battle-weather';
import type { WeatherKind } from '@/types/battle-grid';

const OPTIONS: readonly (WeatherKind | null)[] = [null, ...WEATHER_KINDS];

export function WeatherAction({
    action,
    onChange,
}: ActionFormProps<'weather'>) {
    const tw = useTranslations('battleCommon.weather');

    return (
        <div className="flex flex-wrap gap-1.5">
            {OPTIONS.map((value) => (
                <HudToggleChip
                    key={value ?? 'clear'}
                    active={action.weather === value}
                    onClick={() => onChange({ ...action, weather: value })}
                >
                    {tw(value ?? 'clear')}
                </HudToggleChip>
            ))}
        </div>
    );
}
