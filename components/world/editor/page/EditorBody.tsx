'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { EditorTravelPanel } from './EditorTravelPanel';
import { EditorViewport } from './EditorViewport';
import type { EditorFlags, EditorPage, EditorParts } from './types';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { Button } from '@/components/ui/button';
import { OrnatePanel } from '@/components/world/OrnatePanel';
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

    const leftPanels = isDesktop
        ? [treeShown && 'tree', layersShown && 'layers']
              .filter(Boolean)
              .join('-') || undefined
        : undefined;

    return (
        <div className="world-game-editor-body" data-left-panels={leftPanels}>
            <EditorViewport
                page={page}
                d={d}
                card={card}
                treeShown={treeShown}
            >
                {isDesktop && treeShown ? (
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
                {editor.tools.drawing.tool === 'move' &&
                !editor.tools.eyes.asHeroId ? (
                    <EditorTravelPanel page={page} d={d} />
                ) : null}
            </EditorViewport>
        </div>
    );
}
