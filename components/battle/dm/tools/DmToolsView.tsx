'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { AudioLines, CloudSunRain, Music, Swords, Users } from 'lucide-react';

import { HUD_FRAME_PANEL } from '@/components/hud';
import { HudTabs } from '@/components/hud/form/HudTabs';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { DM_TABS, type DmTab } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import type { DmToolsMode } from '@/lib/utils/battle/dm-tools';

export const DM_PANEL_CLASS = cn(
    HUD_FRAME_PANEL,
    'pointer-events-auto flex min-h-0 flex-col overflow-y-auto p-[11px] pb-4'
);

const TAB_ICONS = {
    battle: <Swords />,
    party: <Users />,
    atmosphere: <CloudSunRain />,
    music: <Music />,
    soundboard: <AudioLines />,
} satisfies Record<DmTab, ReactNode>;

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

    const tabs = DM_TABS.map((id) => ({
        id,
        label: t(`blocks.${id}`),
        icon: TAB_ICONS[id],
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
            <HudTabs
                tabs={tabs}
                value={tab.value}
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
