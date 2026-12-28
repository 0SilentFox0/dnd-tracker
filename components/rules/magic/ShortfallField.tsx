'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';

export function ShortfallField({
    value,
    onChange,
}: {
    value: MagicLayersRules['shortfall'];
    onChange: (shortfall: MagicLayersRules['shortfall']) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const ts = useTranslations('rules.sections.magicLayers');

    return (
        <div className="space-y-1">
            <p className="text-sm text-hud-muted">{ts('shortfall')}</p>
            <HudSegmented
                id="rules-magic-shortfall"
                label={ts('shortfall')}
                value={value}
                options={[
                    { value: 'refuse', label: t('shortfallRefuse') },
                    { value: 'health', label: t('shortfallHealth') },
                ]}
                onValueChange={onChange}
            />
        </div>
    );
}
