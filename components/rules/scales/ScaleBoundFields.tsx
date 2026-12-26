'use client';

import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SCALE_LIMIT } from '@/lib/utils/rules/scales/constants';
import type { Scale } from '@/lib/utils/rules/scales/schema';

const BOUNDS = ['min', 'max', 'start'] as const;

export function ScaleBoundFields({
    id,
    scale,
    onChange: patch,
}: {
    id: string;
    scale: Scale;
    onChange: (next: Partial<Scale>) => void;
}) {
    const t = useTranslations('rulesBuilder.scales.editor');

    return (
        <>
            <div className="grid grid-cols-3 gap-2">
                {BOUNDS.map((bound) => (
                    <div key={bound} className="min-w-0 space-y-1">
                        <Label htmlFor={`${id}-${bound}`}>{t(bound)}</Label>
                        <NumberInput
                            id={`${id}-${bound}`}
                            min={-SCALE_LIMIT}
                            max={SCALE_LIMIT}
                            emptyValue={0}
                            value={scale[bound]}
                            onChange={(value) => patch({ [bound]: value })}
                        />
                    </div>
                ))}
            </div>
            <p className="text-xs text-hud-muted">{t('startHint')}</p>
        </>
    );
}
