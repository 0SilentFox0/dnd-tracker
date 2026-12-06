'use client';

import { useTranslations } from 'next-intl';

import { EditorTravelPanel } from './EditorTravelPanel';
import { EditorViewport } from './EditorViewport';
import type { EditorFlags, EditorPage, EditorParts } from './types';

import { Button } from '@/components/ui/button';
import type { PickedCard } from '@/lib/utils/world/pick-card';
import type { WorldMapDetail } from '@/types/world';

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
            {isDesktop && treeShown ? (
                <aside className="world-glass world-game-side-panel world-game-tree p-2">
                    {parts.mapTree}
                </aside>
            ) : null}
            {isDesktop && layersShown ? (
                <aside className="world-glass world-game-side-panel world-game-layers p-2">
                    {parts.layersPanel}
                </aside>
            ) : null}
            <EditorViewport
                page={page}
                d={d}
                card={card}
                treeShown={treeShown}
            />
            {isDesktop && detailsOpen ? (
                <aside className="world-glass world-game-side-panel world-game-details p-3">
                    <div className="mb-2 flex justify-end">
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={editor.selected.close}
                        >
                            {t('editor.closePanel')}
                        </Button>
                    </div>
                    {parts.panel}
                </aside>
            ) : null}
            {editor.tools.drawing.tool === 'move' &&
            !editor.tools.eyes.asHeroId ? (
                <EditorTravelPanel page={page} d={d} />
            ) : null}
        </div>
    );
}
