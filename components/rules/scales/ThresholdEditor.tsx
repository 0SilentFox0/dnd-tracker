'use client';

import { useTranslations } from 'next-intl';
import { Plus, Trash2 } from 'lucide-react';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { newEffect } from '@/lib/utils/abilities/editor';
import type { StaticEffect } from '@/lib/utils/abilities/schema/effects/effects';
import {
    MAX_SCALE_THRESHOLDS,
    MAX_THRESHOLD_EFFECTS,
    type Scale,
    SCALE_LIMIT,
    SCALE_THRESHOLD_WHEN,
    type ScaleThreshold,
    THRESHOLD_STATS,
} from '@/lib/utils/rules/scales/schema';

const KINDS = ['modifyStat', 'damageBonus', 'flag'] as const;

const PASSIVE = { event: 'passive' } as const;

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
                    <div
                        key={threshold.id}
                        role="group"
                        aria-label={threshold.name}
                        className="space-y-2 rounded-lg border border-hud-accent/15 p-3"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <Input
                                aria-label={t('name')}
                                maxLength={40}
                                className="min-w-0 flex-1 basis-40"
                                placeholder={t('namePlaceholder')}
                                value={threshold.name}
                                aria-invalid={
                                    !threshold.name.trim() || undefined
                                }
                                onChange={(e) =>
                                    set({ ...threshold, name: e.target.value })
                                }
                            />
                            <HudSegmented
                                id={`scale-${scale.id}-${threshold.id}-when`}
                                label={t('when')}
                                value={threshold.when}
                                options={SCALE_THRESHOLD_WHEN.map((value) => ({
                                    value,
                                    label: t(`whenOptions.${value}`),
                                }))}
                                onValueChange={(when) =>
                                    set({ ...threshold, when })
                                }
                            />
                            <NumberInput
                                aria-label={t('value')}
                                className="w-20"
                                min={-SCALE_LIMIT}
                                max={SCALE_LIMIT}
                                emptyValue={0}
                                value={threshold.value}
                                onChange={(value) =>
                                    set({ ...threshold, value })
                                }
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t('remove')}
                                title={t('remove')}
                                onClick={() =>
                                    onChange(
                                        thresholds.filter(
                                            (x) => x.id !== threshold.id
                                        )
                                    )
                                }
                            >
                                <Trash2 aria-hidden />
                            </Button>
                        </div>
                        <NestedEffectsEditor
                            effects={threshold.effects}
                            path={`thresholds.${i}.effects`}
                            className=""
                            limits={{ min: 0, max: MAX_THRESHOLD_EFFECTS }}
                            labels={{
                                heading: t('effects'),
                                add: t('addEffect'),
                            }}
                            create={() =>
                                newEffect('modifyStat', PASSIVE) as StaticEffect
                            }
                            onChange={(effects) =>
                                set({ ...threshold, effects })
                            }
                            renderCard={({ effect, path, actions }) => (
                                <EffectCard
                                    effect={effect}
                                    trigger={PASSIVE}
                                    path={path}
                                    kinds={[...KINDS]}
                                    actions={{
                                        onRemove: actions.onRemove,
                                        onChange: (next) =>
                                            actions.onChange(
                                                next as StaticEffect
                                            ),
                                    }}
                                />
                            )}
                        />
                    </div>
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
