'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import '@/components/hud/tool/hud-tool.css';
import { ToastHost } from '@/components/common/shell/ToastHost';
import { HudPage } from '@/components/hud/page';
import { CopySlidesDialog } from '@/components/show/editor/menu/CopySlidesDialog';
import { SlideDialog } from '@/components/show/editor/SlideDialog';
import { DeckEditorHeader } from '@/components/show/editor/workspace/DeckEditorHeader';
import { DeckOverlayPicker } from '@/components/show/editor/workspace/DeckOverlayPicker';
import { DeckWorkspace } from '@/components/show/editor/workspace/DeckWorkspace';
import { SlideDropZone } from '@/components/show/editor/workspace/SlideDropZone';
import { useMediaQuery, useNotify } from '@/lib/hooks/common';
import {
    useDeck,
    useDeckEditor,
    useDeckEditorKeys,
    useDeckShowActions,
    useDeckWorkspace,
    useLayerEditing,
    useShowControl,
    useShowState,
    useSlideFileDrop,
} from '@/lib/hooks/show';
import type { SlideDeck } from '@/types/media/show';

export function DeckEditorPageClient({
    campaignId,
    deck,
}: {
    campaignId: string;
    deck: SlideDeck;
}) {
    const router = useRouter();

    const notify = useNotify();

    const { data: live = deck } = useDeck(campaignId, deck.id, {
        initial: deck,
    });

    const editor = useDeckEditor(campaignId, deck);

    const workspace = useDeckWorkspace(editor);

    const control = useShowControl(campaignId, notify);

    const { show } = useShowState(campaignId);

    const drop = useSlideFileDrop({
        count: editor.draft.slides.length,
        busy: editor.upload.progress !== null,
        addFiles: editor.upload.addFiles,
        notify,
    });

    const wide = useMediaQuery('(min-width: 1024px)');

    const [dialogId, setDialogId] = useState<string | null>(null);

    const [copyId, setCopyId] = useState<string | null>(null);

    const { draft, dispatch, dirty, saving } = editor;

    const { selected, selectedId } = workspace;

    const layerEdit = useLayerEditing({ editor, slide: selected, notify });

    const dialogIndex = draft.slides.findIndex((s) => s.id === dialogId);

    const dialogSlide =
        dialogIndex === -1
            ? null
            : { slide: draft.slides[dialogIndex], index: dialogIndex };

    const canSave =
        dirty && !saving && !!draft.title.trim() && !editor.deckTooLarge;

    useDeckEditorKeys({
        step: workspace.step,
        move: (dir) => {
            if (selectedId) dispatch({ type: 'move', id: selectedId, dir });
        },
        remove: () => {
            if (selectedId) workspace.removeWithUndo(selectedId);
        },
        save: () => {
            if (canSave) void editor.save();
        },
    });

    const { startShow, menu: showMenu } = useDeckShowActions({
        deck: { id: deck.id, slides: live.slides },
        editor,
        control,
        show,
        onStarted: () => router.push(`/campaigns/${campaignId}/show`),
    });

    const menu = { ...showMenu, copyTo: setCopyId };

    const choose = (id: string) => {
        workspace.select(id);

        if (!wide) setDialogId(id);
    };

    return (
        <HudPage
            width="wide"
            className="lg:flex lg:h-[calc(100dvh-var(--shell-header-h)-var(--rail-bottom-active,0px))] lg:flex-col lg:gap-3 lg:space-y-0 lg:py-3"
        >
            <DeckEditorHeader
                campaignId={campaignId}
                deck={live}
                editor={editor}
                actions={{
                    startShow: () => void startShow(),
                    startDisabled:
                        saving || control.pending || draft.slides.length === 0,
                }}
            />
            <div
                className="flex flex-col gap-4 lg:min-h-0 lg:flex-1"
                data-tour="show.editor"
            >
                <SlideDropZone drop={drop} className="lg:h-full lg:min-h-0">
                    <DeckWorkspace
                        campaignId={campaignId}
                        editor={editor}
                        workspace={workspace}
                        menu={menu}
                        wide={wide}
                        onOpen={choose}
                        layerEdit={layerEdit}
                    />
                </SlideDropZone>
            </div>
            <SlideDialog
                campaignId={campaignId}
                slide={dialogSlide}
                actions={{
                    dispatch,
                    close: () => setDialogId(null),
                    menu: { ...menu, remove: workspace.removeWithUndo },
                    layers: layerEdit,
                }}
            />
            <DeckOverlayPicker
                campaignId={campaignId}
                upload={editor.upload}
                layerEdit={layerEdit}
            />
            <CopySlidesDialog
                campaignId={campaignId}
                source={
                    copyId
                        ? {
                              deckId: deck.id,
                              slides: draft.slides,
                              slideId: copyId,
                          }
                        : null
                }
                onClose={() => setCopyId(null)}
                beforeCopy={async () => !dirty || editor.save()}
            />
            <ToastHost
                toasts={workspace.toasts}
                onDismiss={workspace.dismissToast}
            />
        </HudPage>
    );
}
