'use client';

import { useTranslations } from 'next-intl';

import type { EditorFlags, EditorPage, EditorParts } from './types';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { WorldMapDetail } from '@/types/campaign/world';

export function EditorMobileDialogs({
    page,
    d,
    parts,
    flags,
}: {
    page: EditorPage;
    d: WorldMapDetail;
    parts: EditorParts;
    flags: EditorFlags;
}) {
    const t = useTranslations('world');

    const { editor, trail } = page;

    const { marker } = editor.card;

    const { enemy, layers, dialogs } = editor;

    const closePanel = editor.selected.close;

    return (
        <>
            <ResponsiveDialog
                hud
                open={flags.detailsOpen}
                onOpenChange={(open) => {
                    if (!open) closePanel();
                }}
                title={marker?.name ?? d.map.name}
                description={
                    marker ? t('editor.markerParams') : t('editor.mapParams')
                }
            >
                {parts.panel}
            </ResponsiveDialog>
            <ResponsiveDialog
                hud
                open={!!parts.bubble}
                onOpenChange={(open) => {
                    if (!open) closePanel();
                }}
                title={marker?.name}
            >
                {parts.bubble}
            </ResponsiveDialog>
            <ResponsiveDialog
                hud
                open={!!parts.enemyCard}
                onOpenChange={(open) => {
                    if (!open) enemy.card?.actions.onClose();
                }}
                title={enemy.selected?.name}
            >
                {parts.enemyCard}
            </ResponsiveDialog>
            <ResponsiveDialog
                hud
                open={!!parts.trailBubble}
                onOpenChange={(open) => {
                    if (!open) trail.clear();
                }}
                title={trail.selected?.session?.name ?? t('trail.noSession')}
            >
                {parts.trailBubble}
            </ResponsiveDialog>
            <ResponsiveDialog
                hud
                open={flags.layersShown}
                onOpenChange={layers.panel.set}
                title={t('layers.title')}
            >
                {parts.layersPanel}
            </ResponsiveDialog>
            <ResponsiveDialog
                hud
                open={flags.treeShown}
                onOpenChange={dialogs.tree.set}
                title={t('tree.label')}
            >
                <div className="world-game-tree-dialog">{parts.mapTree}</div>
            </ResponsiveDialog>
        </>
    );
}
