'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { type Scale, scaleLabel } from '@/lib/utils/rules/scales/schema';

type Chosen = MagicLayersRules['scale'];

export function ScaleFields({
    chosen,
    scales,
    locked,
    onChange,
}: {
    chosen: Chosen;
    /** Those that can pay */
    scales: readonly Scale[];
    /** With heroes in the campaign another scale is another reserve */
    locked: boolean;
    onChange: (scale: Chosen) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const tx = useTranslator();

    if (scales.length === 0)
        return <p className="text-sm text-hud-muted">{t('noScales')}</p>;

    const nameOf = (scale: Scale) => {
        const label = scaleLabel(scale);

        return typeof label === 'string' ? label : tx(label.message);
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-hud-ink">{t('scaleSelect')}</p>
                <SelectField
                    aria-label={t('scaleSelect')}
                    className="w-52"
                    disabled={locked}
                    value={chosen?.id ?? ''}
                    options={scales.map((s) => ({
                        value: s.id,
                        label: nameOf(s),
                    }))}
                    onValueChange={(id) =>
                        onChange({ id, change: chosen?.change ?? 'spend' })
                    }
                />
            </div>
            {chosen && (
                <div className="space-y-1">
                    <p className="text-sm text-hud-muted">{t('scaleChange')}</p>
                    <HudSegmented
                        id="rules-magic-scale-change"
                        label={t('scaleChange')}
                        value={chosen.change}
                        options={[
                            { value: 'spend', label: t('scaleSpend') },
                            { value: 'gain', label: t('scaleGain') },
                        ]}
                        onValueChange={(change) =>
                            onChange({ ...chosen, change })
                        }
                    />
                </div>
            )}
            <p className="text-sm text-hud-muted">{t('scaleOutside')}</p>
        </div>
    );
}
