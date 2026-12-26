'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { LoadingState } from '@/components/common/states';
import { Slider } from '@/components/ui/slider';
import { clamp } from '@/lib/utils/common/clamp';
import { activeThresholds } from '@/lib/utils/rules/scales/conflicts';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';

const MechanicPreviewPanel = dynamic(
    () =>
        import('../mechanics/MechanicPreviewPanel').then(
            (m) => m.MechanicPreviewPanel
        ),
    { loading: () => <LoadingState /> }
);

/** The first mechanic that checks the scale, reads it or names it in a formula */
const mechanicOf = (rules: Ruleset, scaleId: string) =>
    rules.customMechanics.list.find((m) => {
        const text = JSON.stringify(m.ability);

        return (
            m.enabled &&
            (text.includes(`"scale":"${scaleId}"`) ||
                new RegExp(`\\bscale_${scaleId}(_chance)?\\b`).test(text))
        );
    });

export function ScalePreview({
    scale,
    name,
    rules,
}: {
    scale: Scale;
    name: string;
    rules: Ruleset;
}) {
    const t = useTranslations('rulesBuilder.scales.preview');

    const [picked, setPicked] = useState(scale.start);

    const span = scale.max - scale.min;

    const value = clamp(picked, scale.min, Math.max(scale.max, scale.min));

    const shareOf = (n: number) =>
        span > 0 ? (clamp(n - scale.min, 0, span) / span) * 100 : 0;

    const active = activeThresholds(scale.thresholds, value);

    const mechanic = mechanicOf(rules, scale.id);

    return (
        <aside className="min-w-0 space-y-3 rounded-lg border border-hud-accent/15 p-3 text-sm">
            <h3 className="hud-book text-lg text-hud-ink">{t('title')}</h3>
            <div
                role="img"
                aria-label={t('barAria', { name, value, max: scale.max })}
                className="relative h-3 rounded-sm bg-hud-ink/10"
            >
                <div
                    className="h-full rounded-sm"
                    style={{
                        width: `${shareOf(value)}%`,
                        backgroundColor: scale.color,
                    }}
                />
                {scale.thresholds.map((threshold) => (
                    <span
                        key={threshold.id}
                        aria-hidden
                        title={threshold.name}
                        className="absolute -top-1 h-5 w-0.5 bg-hud-ink/60"
                        style={{ left: `${shareOf(threshold.value)}%` }}
                    />
                ))}
            </div>
            <p className="text-hud-ink">
                {t('current')}: {value}
            </p>
            {span > 0 && (
                <Slider
                    aria-label={t('current')}
                    min={scale.min}
                    max={scale.max}
                    step={1}
                    value={[value]}
                    onValueChange={([next]) => setPicked(next)}
                />
            )}
            <p aria-live="polite" className="text-hud-muted">
                {active.length > 0
                    ? t('thresholdsActive', {
                          names: active.map((x) => x.name).join(', '),
                      })
                    : t('noThreshold')}
            </p>
            {mechanic ? (
                <MechanicPreviewPanel
                    mechanic={mechanic}
                    rules={rules}
                    scale={{ id: scale.id, value }}
                />
            ) : (
                <p className="text-hud-muted">{t('noCheck')}</p>
            )}
        </aside>
    );
}
