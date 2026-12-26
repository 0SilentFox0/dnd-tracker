'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCampaignScales } from '@/lib/hooks/campaigns';
import { useText } from '@/lib/i18n/react/use-text';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Scale } from '@/lib/utils/rules/scales/schema';

/** The hero's scales that live between battles */
export function useKeptScales(): Scale[] {
    const { campaignId, sheet } = useProfile();

    return useCampaignScales(campaignId).filter(
        (s) => s.enabled && s.keep === 'always' && sheet.scales?.[s.id]
    );
}

export function ScaleFields({
    scales,
    values,
    onChange,
}: {
    scales: readonly Scale[];
    values: Record<string, string>;
    onChange: Dispatch<SetStateAction<Record<string, string>>>;
}) {
    const t = useTranslations('rest.resources');

    const text = useText();

    if (scales.length === 0) return null;

    return (
        <fieldset className="col-span-3 space-y-2">
            <legend className="hud-label">{t('scales')}</legend>
            {scales.map((scale) => (
                <div
                    key={scale.id}
                    className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-2"
                >
                    <Label htmlFor={`res-scale-${scale.id}`}>
                        {text(scaleLabel(scale))}
                    </Label>
                    <Input
                        id={`res-scale-${scale.id}`}
                        type="number"
                        min={scale.min}
                        max={scale.max}
                        value={values[scale.id] ?? ''}
                        onChange={(e) =>
                            onChange((v) => ({
                                ...v,
                                [scale.id]: e.target.value,
                            }))
                        }
                    />
                </div>
            ))}
        </fieldset>
    );
}
