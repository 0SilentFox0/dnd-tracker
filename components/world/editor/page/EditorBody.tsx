'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { EditorTravelPanel } from './EditorTravelPanel';
import { EditorViewport } from './EditorViewport';
import type { EditorFlags, EditorPage, EditorParts } from './types';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { Button } from '@/components/ui/button';
import { OrnatePanel } from '@/components/world/OrnatePanel';
import { useWorldHudGrid, useWorldLists } from '@/lib/hooks/world';
import type { PickedCard } from '@/lib/utils/world/pick-card';
import type { WorldMapDetail } from '@/types/campaign/world';

export function EditorBody({
    page,
    d,
    card,
    parts,
    flags,
}: {
    page: EditorPage;
    d: WorldMapDetail;
    card: PickedCard | undefined;
    parts: EditorParts;
    flags: EditorFlags;
}) {
    const t = useTranslations('world');

    const { editor, isDesktop } = page;

    const { treeShown, layersShown, detailsOpen } = flags;

    const { drawing, eyes } = editor.tools;

    const travelling = drawing.tool === 'move' && !eyes.asHeroId;

    const { areaRef, probeRef, grid } = useWorldHudGrid({
        campaignId: page.campaignId,
        viewer: 'dm',
        active: isDesktop,
        open: {
            lists: treeShown || layersShown,
            // the journey list follows the tool; the hero's eyes always have it
            places:
                treeShown ||
                layersShown ||
                !!eyes.asHeroId ||
                drawing.tool === 'select' ||
                drawing.tool === 'move',
            work: detailsOpen ? 'details' : travelling ? 'travel' : null,
            filters: false,
        },
    });

    const lists = useWorldLists(editor, !!grid);

    // the grid shows one list at a time
    const treeAside = treeShown && !(grid && layersShown);

    const leftPanels =
        isDesktop && !grid
            ? [treeShown && 'tree', layersShown && 'layers']
                  .filter(Boolean)
                  .join('-') || undefined
            : undefined;

    const closeDemanded = (id: 'places' | 'work') => {
        if (id === 'work') editor.selected.close();
        else {
            lists.tree.set(false);
            lists.layers.set(false);
        }
    };

    return (
        <div className="world-game-editor-body" data-left-panels={leftPanels}>
            <EditorViewport
                page={page}
                d={d}
                card={card}
                treeShown={treeShown}
                hud={{
                    areaRef,
                    probeRef,
                    grid,
                    lists,
                    listsShown: !!grid && (treeShown || layersShown),
                    onDemandClose: closeDemanded,
                }}
            >
                {isDesktop && treeAside ? (
                    <InHudHost id="places">
                        <aside className="world-glass world-game-side-panel world-game-tree p-2">
                            {parts.mapTree}
                        </aside>
                    </InHudHost>
                ) : null}
                {isDesktop && layersShown ? (
                    <InHudHost id="places">
                        <aside className="world-glass world-game-side-panel world-game-layers p-2">
                            {parts.layersPanel}
                        </aside>
                    </InHudHost>
                ) : null}
                {isDesktop && detailsOpen ? (
                    <InHudHost id="work">
                        <OrnatePanel
                            as="aside"
                            className="world-game-side-panel world-game-details"
                        >
                            <Button
                                size="icon"
                                variant="ghost"
                                className="world-ornate-close"
                                aria-label={t('editor.closePanel')}
                                title={t('editor.closePanel')}
                                onClick={editor.selected.close}
                            >
                                <X aria-hidden className="size-5" />
                            </Button>
                            <div className="world-ornate-scroll">{parts.panel}</div>
                        </OrnatePanel>
                    </InHudHost>
                ) : null}
                {travelling ? (
                    <EditorTravelPanel page={page} d={d} />
                ) : null}
            </EditorViewport>
        </div>
    );
}
