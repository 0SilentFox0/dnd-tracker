import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    BlessingDimension,
    FortuneInput,
} from '@/systems/wfrp/rules/public';

type Prayer = NonNullable<FortuneInput['prayer']>;

const MAX_STEPS = 20;

interface PrayerOvercastPickerProps {
    value: Prayer | undefined;
    directions: readonly BlessingDimension[];
    onChange: (next: Prayer | undefined) => void;
}

export function PrayerOvercastPicker({
    value,
    directions,
    onChange,
}: PrayerOvercastPickerProps) {
    const t = useTranslations('wfrpMagic.ui.cast');

    const prayer = value ?? {};

    const step = (dim: keyof Prayer, by: 1 | -1) => {
        const { [dim]: _dropped, ...rest } = prayer;

        const next = clamp((prayer[dim] ?? 0) + by, 0, MAX_STEPS);

        const merged = next > 0 ? { ...rest, [dim]: next } : rest;

        onChange(Object.keys(merged).length > 0 ? merged : undefined);
    };

    return (
        <div role="group" aria-label={t('prayerTitle')} className="mt-2">
            <div className="text-sm text-hud-ink">{t('prayerTitle')}</div>
            {directions.map((dimension) => {
                const dimName = t(`blessings.${dimension}`);

                return (
                    <div
                        key={dimension}
                        className="mt-1 flex items-center gap-2 text-sm"
                    >
                        <span className="w-24 text-hud-soft">{dimName}</span>
                        <HudButton
                            type="button"
                            aria-label={t('overcastLess', { dim: dimName })}
                            disabled={!prayer[dimension]}
                            onClick={() => step(dimension, -1)}
                        >
                            −
                        </HudButton>
                        <span className="w-8 text-center text-[var(--ink)]">
                            {prayer[dimension] ?? 0}
                        </span>
                        <HudButton
                            type="button"
                            aria-label={t('overcastMore', { dim: dimName })}
                            disabled={(prayer[dimension] ?? 0) >= MAX_STEPS}
                            onClick={() => step(dimension, 1)}
                        >
                            +
                        </HudButton>
                    </div>
                );
            })}
            <div className="mt-1 text-xs text-hud-soft">{t('prayerHint')}</div>
        </div>
    );
}
