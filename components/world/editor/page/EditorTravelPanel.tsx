'use client';

import { useTranslations } from 'next-intl';

import type { EditorPage } from './types';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { HudButton } from '@/components/hud';
import { SessionsPanel } from '@/components/world/travel/SessionsPanel';
import { TravelPanel } from '@/components/world/travel/TravelPanel';
import type { TravelMoved } from '@/lib/hooks/world';
import type { WorldMapDetail } from '@/types/campaign/world';

export function EditorTravelPanel({
    page,
    d,
}: {
    page: EditorPage;
    d: WorldMapDetail;
}) {
    const t = useTranslations('world');

    const { editor, isDesktop, travelPanel, heroSelection, sessions } = page;

    const { openMap } = editor.actions;

    return (
        <InHudHost id="work">
            <div
                data-tour="world.travel"
                hidden={!isDesktop && !travelPanel.open}
                className="world-glass world-game-side-panel world-game-travel p-2"
            >
                {!isDesktop && (
                    <HudButton
                        className="min-h-11"
                        onClick={() => travelPanel.set(false)}
                    >
                        {t('editor.closePanel')}
                    </HudButton>
                )}
                <TravelPanel
                    campaignId={page.campaignId}
                    mapId={d.map.id}
                    heroes={editor.data.roster.heroes}
                    onMapIds={(d.heroes ?? []).map((h) => h.id)}
                    target={editor.tools.moveTarget}
                    session={{
                        hasActive: !!sessions.active,
                        selection: heroSelection,
                    }}
                    actions={{
                        onPickTarget: () => editor.tools.drawing.setTool('move'),
                        onMoved: (e: TravelMoved) =>
                            e.kind !== 'travel' &&
                            openMap(e.destMapId, { keepTool: true }),
                    }}
                />
                <SessionsPanel campaignId={page.campaignId} />
            </div>
        </InHudHost>
    );
}
