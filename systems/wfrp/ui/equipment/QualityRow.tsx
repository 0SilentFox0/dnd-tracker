'use client';

import { useTranslations } from 'next-intl';

import { NumberField } from './NumberField';

import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import type { WfrpConditionKey } from '@/systems/wfrp/constants/conditions';
import {
    QUALITY_REGISTRY,
    QUALITY_VALUE_MAX,
    type QualityRef,
} from '@/systems/wfrp/rules/equipment';

const STRENGTH_MODES = ['none', 'fixed', 'wielder'] as const;

const DEFAULT_HOLD_STRENGTH = 50;

export function QualityRow({
    id,
    quality: r,
    conditionOptions,
    onChange,
    onRemove,
}: {
    id: string;
    quality: QualityRef;
    conditionOptions: { value: string; label: string }[];
    onChange(next: QualityRef): void;
    onRemove(): void;
}) {
    const t = useTranslations('wfrpEquipmentEditor.editor');

    const tq = useTranslations('wfrpEquipment.qualities');

    const patchRef = (patch: Partial<QualityRef>) =>
        onChange({ ...r, ...patch });

    const strengthMode =
        r.strength === 'wielder' ? 'wielder' : r.strength ? 'fixed' : 'none';

    const setStrengthMode = (mode: string) =>
        patchRef({
            strength:
                mode === 'wielder'
                    ? 'wielder'
                    : mode === 'fixed'
                      ? DEFAULT_HOLD_STRENGTH
                      : undefined,
        });

    return (
        <li className="flex min-h-11 items-end gap-2">
            <span className="min-w-0 flex-1 self-center text-sm">
                {tq(r.key)}
            </span>
            {r.condition && (
                <div className="w-32">
                    <SelectField
                        id={`${id}-${r.key}-condition`}
                        value={r.condition}
                        onValueChange={(c) =>
                            onChange({
                                ...r,
                                condition: c as WfrpConditionKey,
                                ...(c !== 'entangled' && {
                                    strength: undefined,
                                }),
                            })
                        }
                        options={conditionOptions}
                        triggerClassName="min-h-11 w-full"
                    />
                </div>
            )}
            {r.key === 'inflict' && r.condition === 'entangled' && (
                <>
                    <div className="w-32">
                        <SelectField
                            id={`${id}-${r.key}-strength-mode`}
                            aria-label={t('holdStrength')}
                            value={strengthMode}
                            onValueChange={(m) => setStrengthMode(m)}
                            options={STRENGTH_MODES.map((m) => ({
                                value: m,
                                label: t(`holdStrength_${m}`),
                            }))}
                            triggerClassName="min-h-11 w-full"
                        />
                    </div>
                    {typeof r.strength === 'number' && (
                        <div className="w-24">
                            <NumberField
                                id={`${id}-${r.key}-strength`}
                                label={t('holdStrength')}
                                value={r.strength}
                                min={1}
                                max={100}
                                onChange={(n) => patchRef({ strength: n })}
                            />
                        </div>
                    )}
                </>
            )}
            {QUALITY_REGISTRY[r.key].hasValue && (
                <div className="w-24">
                    <NumberField
                        id={`${id}-${r.key}`}
                        label={t('qualityValue')}
                        value={r.value}
                        min={1}
                        max={QUALITY_VALUE_MAX}
                        onChange={(n) => patchRef({ value: n })}
                    />
                </div>
            )}
            <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={t('removeQuality', {
                    name: tq(r.key),
                })}
                onClick={onRemove}
            >
                ×
            </Button>
        </li>
    );
}
