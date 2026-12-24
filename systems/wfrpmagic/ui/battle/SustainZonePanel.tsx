'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import type { HeroPanelProps } from '@/components/systems/types';
import { useSustainZonePanel } from '@/systems/wfrp/hooks/magic/useSustainZonePanel';

export function SustainZonePanel({ hero }: HeroPanelProps) {
    const t = useTranslations('wfrpMagic.ui.sustain');

    const panel = useSustainZonePanel(hero);

    if (!panel) return null;

    return (
        <div className="mt-2 space-y-1.5">
            <div className="text-xs text-hud-soft uppercase">{t('title')}</div>
            {panel.zones.map((zone) => (
                <HudButton
                    key={zone.zoneId}
                    type="button"
                    disabled={panel.isPending}
                    className="h-10 w-full border border-white/25 px-2 text-left text-sm text-[var(--bone)] disabled:opacity-50"
                    onClick={() => panel.sustain(zone)}
                >
                    {t('zone', { spell: zone.spellName })}
                </HudButton>
            ))}
        </div>
    );
}
