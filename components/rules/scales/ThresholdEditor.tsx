'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { ThresholdRow } from './ThresholdRow';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { Button } from '@/components/ui/button';
import { MAX_SCALE_THRESHOLDS, THRESHOLD_STATS } from '@/lib/utils/rules/scales/constants';
import type { Scale, ScaleThreshold } from '@/lib/utils/rules/scales/schema';

const offersStat = (stat: string) => THRESHOLD_STATS.has(stat);

function freeId(thresholds: readonly ScaleThreshold[]): string {
    let n = 1;

    while (thresholds.some((t) => t.id === `t${n}`)) n++;

    return `t${n}`;
}

export function ThresholdEditor({
    campaignId,
    scale,
    onChange,
}: {
    campaignId: string;
    scale: Scale;
    onChange: (thresholds: ScaleThreshold[]) => void;
}) {
    const t = useTranslations('rulesBuilder.scales.thresholds');

    const { thresholds } = scale;

    const set = (next: ScaleThreshold) =>
        onChange(thresholds.map((x) => (x.id === next.id ? next : x)));

    return (
        <AbilityEditorProvider
            value={{ campaignId, errorsByPath: {}, offersStat }}
        >
            <fieldset className="space-y-2">
                <legend className="hud-sc text-sm text-hud-soft">
                    {t('title')}
                </legend>
                <p className="text-sm text-hud-muted">
                    {thresholds.length === 0 ? t('empty') : t('hint')}
                </p>
                {thresholds.map((threshold, i) => (
                    <ThresholdRow
                        key={threshold.id}
                        scaleId={scale.id}
                        index={i}
                        threshold={threshold}
                        onChange={set}
                        onRemove={() =>
                            onChange(
                                thresholds.filter((x) => x.id !== threshold.id)
                            )
                        }
                    />
                ))}
                {thresholds.length >= MAX_SCALE_THRESHOLDS ? (
                    <p className="text-sm text-hud-muted">
                        {t('limit', { max: MAX_SCALE_THRESHOLDS })}
                    </p>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                            onChange([
                                ...thresholds,
                                {
                                    id: freeId(thresholds),
                                    name: t('newName'),
                                    when: 'atLeast',
                                    value: scale.max,
                                    effects: [],
                                },
                            ])
                        }
                    >
                        <Plus aria-hidden />
                        {t('add')}
                    </Button>
                )}
            </fieldset>
        </AbilityEditorProvider>
    );
}
