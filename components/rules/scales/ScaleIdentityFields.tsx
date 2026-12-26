'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useText } from '@/lib/i18n/react/use-text';
import { SCALE_COLORS } from '@/lib/utils/rules/scales/constants';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Scale } from '@/lib/utils/rules/scales/schema';

export function ScaleIdentityFields({
    id,
    scale,
    onChange: patch,
}: {
    id: string;
    scale: Scale;
    onChange: (next: Partial<Scale>) => void;
}) {
    const t = useTranslations('rulesBuilder.scales.editor');

    const text = useText();

    const shown = text(scaleLabel(scale));

    return (
        <>
            <div className="space-y-1">
                <Label htmlFor={`${id}-name`}>{t('name')}</Label>
                <Input
                    id={`${id}-name`}
                    maxLength={40}
                    value={scale.name}
                    placeholder={scale.ready ? shown : t('namePlaceholder')}
                    aria-invalid={
                        (!scale.ready && !scale.name.trim()) || undefined
                    }
                    onChange={(e) => patch({ name: e.target.value })}
                />
            </div>
            <div className="space-y-1">
                <Label htmlFor={`${id}-description`}>{t('description')}</Label>
                <Textarea
                    id={`${id}-description`}
                    maxLength={500}
                    value={scale.description ?? ''}
                    placeholder={t('descriptionPlaceholder')}
                    onChange={(e) =>
                        patch({ description: e.target.value || undefined })
                    }
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('color')}</p>
                <HudSegmented
                    id={`${id}-color`}
                    label={t('color')}
                    value={scale.color}
                    options={SCALE_COLORS.map((color, i) => ({
                        value: color,
                        label: t('colorOption', { n: i + 1 }),
                        icon: (
                            <span
                                className="block size-4 rounded-full"
                                style={{ backgroundColor: color }}
                            />
                        ),
                    }))}
                    onValueChange={(color) => patch({ color })}
                />
            </div>
        </>
    );
}
