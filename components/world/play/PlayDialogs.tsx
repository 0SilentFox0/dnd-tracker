'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { MapTree } from '@/components/world/nav/MapTree';
import { PlayJournal } from '@/components/world/play/PlayJournal';
import type { WorldPlayView } from '@/lib/hooks/world';
import type { WorldView } from '@/types/campaign/world';

interface PlayDialogsProps {
    campaignId: string;
    view: WorldView;
    state: WorldPlayView;
    nodes: { marker: ReactNode; trail: ReactNode; notes: ReactNode };
}

export function PlayDialogs({
    campaignId,
    view,
    state,
    nodes,
}: PlayDialogsProps) {
    const { play, trail, isDesktop, journal } = state;

    const t = useTranslations('world');

    const marker = play.selectedMarker;

    return (
        <>
            <ResponsiveDialog
                hud
                open={journal.open}
                onOpenChange={journal.set}
                title={t('play.journal')}
            >
                <div className="flex flex-col gap-3">
                    <PlayJournal campaignId={campaignId} play={play} />
                </div>
            </ResponsiveDialog>
            <ResponsiveDialog
                hud
                open={play.tree.open}
                onOpenChange={play.tree.set}
                title={t('tree.label')}
            >
                <div className="world-game-tree-dialog">
                    <MapTree
                        maps={view.maps}
                        activeId={view.map.id}
                        onOpen={play.openMap}
                    />
                </div>
            </ResponsiveDialog>
            {isDesktop ? null : (
                <>
                    <ResponsiveDialog
                        hud
                        open={!!nodes.marker}
                        onOpenChange={(open) => {
                            if (!open) play.select(null);
                        }}
                        title={marker?.name}
                    >
                        {nodes.marker}
                    </ResponsiveDialog>
                    <ResponsiveDialog
                        hud
                        open={!!nodes.trail}
                        onOpenChange={(open) => {
                            if (!open) trail.clear();
                        }}
                        title={
                            trail.selected?.session?.name ??
                            t('trail.noSession')
                        }
                    >
                        {nodes.trail}
                    </ResponsiveDialog>
                    <ResponsiveDialog
                        hud
                        open={!!marker && play.details.open}
                        onOpenChange={play.details.set}
                        title={marker?.name ?? ''}
                    >
                        {nodes.notes}
                    </ResponsiveDialog>
                </>
            )}
        </>
    );
}
