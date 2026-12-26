'use client';

import { useTranslations } from 'next-intl';

import { HudChipTabs } from '@/components/hud/page/HudChipTabs';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    type BattleViewMode,
    MAP_TAB,
    type MobileBattleTab,
    useBattleSceneData,
} from '@/lib/hooks/battle';

const SECTION =
    'hud-sc text-sm tracking-[.1em] text-[color-mix(in_srgb,var(--hud-accent-fg)_75%,var(--hud-muted))]';

/** Map or columns on the desktop, the tabs of the phone */
export function ViewModeSections({
    view,
    tabs,
}: {
    view?: { mode: BattleViewMode; set: (mode: BattleViewMode) => void };
    tabs?: { value: MobileBattleTab; set: (tab: MobileBattleTab) => void };
}) {
    const ts = useTranslations('battle.scene');

    const tSides = useTranslations('battle.sides');

    const td = useTranslations('battle.drawers');

    const {
        battle,
        roster: { allies, enemies },
    } = useBattleSceneData();

    const hasMap = !!battle.map;

    return (
        <>
            {view && hasMap && (
                <section className="flex flex-col gap-1.5">
                    <h3 className={SECTION}>{td('view')}</h3>
                    <HudChipTabs
                        ariaLabel={ts('viewMode')}
                        items={[
                            {
                                key: 'map',
                                label: ts('viewMap'),
                                active: view.mode === 'map',
                                onSelect: () => view.set('map'),
                            },
                            {
                                key: 'columns',
                                label: ts('viewColumns'),
                                active: view.mode === 'columns',
                                onSelect: () => view.set('columns'),
                            },
                        ]}
                    />
                </section>
            )}
            {tabs && (
                <section className="flex flex-col gap-1.5">
                    <h3 className={SECTION}>{td('view')}</h3>
                    <HudChipTabs
                        wrap
                        ariaLabel={ts('viewMode')}
                        items={[
                            ...(hasMap
                                ? [
                                      {
                                          key: MAP_TAB,
                                          label: ts('viewMap'),
                                          active: tabs.value === MAP_TAB,
                                          onSelect: () => tabs.set(MAP_TAB),
                                      },
                                  ]
                                : []),
                            {
                                key: ParticipantSide.ALLY,
                                label: `${tSides('allies')} ${allies.length}`,
                                active: tabs.value === ParticipantSide.ALLY,
                                onSelect: () => tabs.set(ParticipantSide.ALLY),
                            },
                            {
                                key: ParticipantSide.ENEMY,
                                label: `${tSides('enemies')} ${enemies.length}`,
                                active: tabs.value === ParticipantSide.ENEMY,
                                onSelect: () => tabs.set(ParticipantSide.ENEMY),
                            },
                        ]}
                    />
                </section>
            )}
        </>
    );
}
