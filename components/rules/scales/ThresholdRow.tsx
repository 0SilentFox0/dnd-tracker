'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { newEffect } from '@/lib/utils/abilities/editor';
import type { StaticEffect } from '@/lib/utils/abilities/schema/effects/effects';
import {
    MAX_THRESHOLD_EFFECTS,
    SCALE_LIMIT,
    SCALE_THRESHOLD_WHEN,
} from '@/lib/utils/rules/scales/constants';
import type { ScaleThreshold } from '@/lib/utils/rules/scales/schema';

const KINDS = ['modifyStat', 'damageBonus', 'flag'] as const;

const PASSIVE = { event: 'passive' } as const;

export function ThresholdRow({
    scaleId,
    index,
    threshold,
    onChange,
    onRemove,
}: {
    scaleId: string;
    index: number;
    threshold: ScaleThreshold;
    onChange: (next: ScaleThreshold) => void;
    onRemove: () => void;
}) {
    const t = useTranslations('rulesBuilder.scales.thresholds');

    return (
                    <div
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
                                    onChange({ ...threshold, name: e.target.value })
                                }
                            />
                            <HudSegmented
                                id={`scale-${scaleId}-${threshold.id}-when`}
                                label={t('when')}
                                value={threshold.when}
                                options={SCALE_THRESHOLD_WHEN.map((value) => ({
                                    value,
                                    label: t(`whenOptions.${value}`),
                                }))}
                                onValueChange={(when) =>
                                    onChange({ ...threshold, when })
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
                                    onChange({ ...threshold, value })
                                }
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t('remove')}
                                title={t('remove')}
                                onClick={onRemove}
                            >
                                <Trash2 aria-hidden />
                            </Button>
                        </div>
                        <NestedEffectsEditor
                            effects={threshold.effects}
                            path={`thresholds.${index}.effects`}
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
                                onChange({ ...threshold, effects })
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
    );
}
