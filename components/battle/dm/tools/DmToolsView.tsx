'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    AudioLines,
    CloudSunRain,
    type LucideIcon,
    Music,
    Swords,
    Users,
} from 'lucide-react';

import { HUD_FRAME_PANEL } from '@/components/hud';
import { HudTabs } from '@/components/hud/form/HudTabs';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { HUD_PARTS } from '@/lib/constants/battle/hud';
import type { DmTab } from '@/lib/hooks/battle';
import { useHudParts } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import type { DmToolsMode } from '@/lib/utils/battle/dm-tools';

export const DM_PANEL_CLASS = cn(
    HUD_FRAME_PANEL,
    'pointer-events-auto flex min-h-0 flex-col overflow-y-auto p-[11px] pb-4'
);

export const DM_TAB_ICONS = {
    battle: Swords,
    party: Users,
    atmosphere: CloudSunRain,
    music: Music,
    soundboard: AudioLines,
} satisfies Record<DmTab, LucideIcon>;

/** Made once: a new element would draw every icon again on each battle delta */
const TAB_ICONS = Object.fromEntries(
    Object.entries(DM_TAB_ICONS).map(([id, Icon]) => [id, <Icon key={id} />])
) as Record<DmTab, ReactNode>;

const TAB_TOURS: Partial<Record<DmTab, string>> = {
    battle: 'battle.dm-actions',
    party: 'battle.dm-party',
    music: 'battle.dm-music',
    soundboard: 'battle.dm-soundboard',
};

/** The tabs of the DM panel around whatever fills them */
export function DmToolsView({
    tab,
    mode,
    body,
}: {
    tab: { value: DmTab; set(tab: DmTab): void };
    mode: { value: DmToolsMode; set(mode: DmToolsMode): void };
    body: Record<DmTab, ReactNode>;
}) {
    const t = useTranslations('battleDm');

    const parts = useHudParts('dm');

    const value = parts.shown.includes(tab.value) ? tab.value : parts.shown[0];

    const hiddenTours = HUD_PARTS.dm.ids
        .filter((id) => !parts.shown.includes(id))
        .flatMap((id) => TAB_TOURS[id] ?? []);

    // hidden tabs stay mounted and no body moves: a moved iframe reloads
    const tabs = HUD_PARTS.dm.ids.map((id) => ({
        id,
        label: t(`blocks.${id}`),
        icon: TAB_ICONS[id],
        hidden: !parts.shown.includes(id),
        tour: TAB_TOURS[id],
        content: (
            <section data-block={id} className="min-h-0">
                <h3 className="hud-sc flex items-center gap-2.5 px-3.5 pt-3 pb-2 text-xl font-semibold text-hud-ink after:ml-1.5 after:h-px after:flex-1 after:bg-gradient-to-r after:from-hud-rule after:to-transparent before:size-[7px] before:rotate-45 before:bg-hud-accent-fg">
                    {t(`heads.${id}`)}
                </h3>
                <div className="flex flex-wrap gap-1 px-1 pb-2">{body[id]}</div>
            </section>
        ),
    }));

    return (
        <>
            {hiddenTours.length > 0 && (
                <span hidden data-tour-hidden={hiddenTours.join(' ')} />
            )}
            <HudTabs
                tabs={tabs}
                listOrder={parts.all}
                value={value}
                onValueChange={tab.set}
                keepMounted
                styles={{
                    variant: 'panel',
                    content: 'min-h-0 max-h-[26rem] overflow-y-auto',
                }}
            />
            <div className="mt-1 flex items-center justify-end gap-2 border-t border-hud-rule pt-2 text-xs text-hud-muted">
                <span>{t('drawer.actionSet')}</span>
                <HudSegmented<DmToolsMode>
                    id="dm-tools-mode"
                    label={t('drawer.actionSet')}
                    value={mode.value}
                    onValueChange={mode.set}
                    options={[
                        { value: 'simple', label: t('drawer.simple') },
                        { value: 'advanced', label: t('drawer.advanced') },
                    ]}
                />
            </div>
        </>
    );
}
