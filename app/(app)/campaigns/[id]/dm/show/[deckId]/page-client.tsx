'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Images } from 'lucide-react';

import '@/components/hud/tool/hud-tool.css';
import { ToastHost } from '@/components/common/shell/ToastHost';
import { EmptyState } from '@/components/common/states';
import { HudPage } from '@/components/hud/page';
import { CopySlidesDialog } from '@/components/show/editor/menu/CopySlidesDialog';
import type { SlideMenuActions } from '@/components/show/editor/menu/slide-menu-items';
import { OverlayPickerDialog } from '@/components/show/editor/overlay/OverlayPickerDialog';
import { SlideDialog } from '@/components/show/editor/SlideDialog';
import { AddSlidesMenu } from '@/components/show/editor/workspace/AddSlidesMenu';
import { DeckEditorHeader } from '@/components/show/editor/workspace/DeckEditorHeader';
import { SlideCanvas } from '@/components/show/editor/workspace/SlideCanvas';
import { SlideDropZone } from '@/components/show/editor/workspace/SlideDropZone';
import { SlideFilmstrip } from '@/components/show/editor/workspace/SlideFilmstrip';
import { SlideInspector } from '@/components/show/editor/workspace/SlideInspector';
import { SlidePager } from '@/components/show/editor/workspace/SlidePager';
import { useMediaQuery, useNotify } from '@/lib/hooks/common';
import {
    useDeck,
    useDeckEditor,
    useDeckEditorKeys,
    useDeckWorkspace,
    useLayerEditing,
    useShowControl,
    useShowState,
    useSlideFileDrop,
} from '@/lib/hooks/show';
import type { SlideDeck } from '@/types/show';

export function DeckEditorPageClient({
    campaignId,
    deck,
}: {
    campaignId: string;
    deck: SlideDeck;
}) {
    const t = useTranslations('show');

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

    const { selected, selectedId, index } = workspace;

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

    const startShow = async (slideId?: string) => {
        if (dirty && !(await editor.save())) return;

        if (await control.send({ action: 'open', deckId: deck.id, slideId }))
            router.push(`/campaigns/${campaignId}/show`);
    };

    const savedIds = useMemo(
        () => new Set(live.slides.map((s) => s.id)),
        [live.slides]
    );

    const coverId =
        show?.cover?.deckId === deck.id ? show.cover.slide.id : null;

    const menu: SlideMenuActions = {
        cover: {
            coverId,
            savedIds,
            toggle: (id, isCover) =>
                void control.send(
                    isCover
                        ? { action: 'clearCover' }
                        : { action: 'setCover', deckId: deck.id, slideId: id }
                ),
        },
        duplicate: (id) => dispatch({ type: 'duplicate', id }),
        replaceImage: (id, file) => void editor.upload.replaceImage(id, file),
        startFrom: (id) => void startShow(id),
        copyTo: setCopyId,
        toggleHidden: (id) =>
            dispatch({
                type: 'update',
                id,
                patch: {
                    hidden: !draft.slides.find((s) => s.id === id)?.hidden,
                },
            }),
    };

    const choose = (id: string) => {
        workspace.select(id);

        if (!wide) setDialogId(id);
    };

    const filmstrip = (
        <SlideFilmstrip
            orientation={wide ? 'vertical' : 'horizontal'}
            slides={draft.slides}
            selectedId={selectedId}
            actions={{
                select: workspace.select,
                open: choose,
                dispatch,
                remove: workspace.removeWithUndo,
                menu,
            }}
            add={
                <AddSlidesMenu
                    campaignId={campaignId}
                    upload={editor.upload}
                    count={draft.slides.length}
                    onTextAdded={choose}
                    compact={!wide}
                />
            }
            footer={
                wide && selected ? (
                    <SlidePager
                        index={index}
                        count={draft.slides.length}
                        onStep={workspace.step}
                    />
                ) : undefined
            }
        />
    );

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
                    <div className="grid gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[11rem_minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)]">
                        {wide && (
                            <div className="h-full min-h-0">{filmstrip}</div>
                        )}
                        {selected ? (
                            <SlideCanvas
                                slide={selected}
                                index={index}
                                count={draft.slides.length}
                                onStep={workspace.step}
                                edit={wide ? layerEdit : undefined}
                                wide={wide}
                            />
                        ) : (
                            <EmptyState
                                icon={Images}
                                title={t('deckEditor.emptyTitle')}
                                description={t('deckEditor.emptyDescription')}
                            />
                        )}
                        {wide && (
                            <aside className="ds-panel h-full min-h-0 overflow-y-auto rounded-xl p-3">
                                <SlideInspector
                                    campaignId={campaignId}
                                    slide={
                                        selected
                                            ? { slide: selected, index }
                                            : null
                                    }
                                    revision={editor.revision}
                                    actions={{
                                        dispatch,
                                        close: () => undefined,
                                        menu: {
                                            ...menu,
                                            remove: workspace.removeWithUndo,
                                        },
                                        layers: layerEdit,
                                    }}
                                    variant="panel"
                                />
                            </aside>
                        )}
                    </div>
                    {!wide && filmstrip}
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
            <OverlayPickerDialog
                campaignId={campaignId}
                open={layerEdit.overlayPicker.open}
                onOpenChange={layerEdit.overlayPicker.setOpen}
                onPick={{
                    upload: async (file) => {
                        const up = await editor.upload.uploadOverlay(file);

                        if (!up) return;

                        layerEdit.actions.addOverlay(
                            { kind: 'upload', url: up.url },
                            up.aspect
                        );
                        layerEdit.overlayPicker.setOpen(false);
                    },
                    content: (o) => {
                        layerEdit.actions.addOverlay(
                            {
                                kind: 'content',
                                url: o.imageUrl,
                                ref: { type: o.type, id: o.id },
                            },
                            null
                        );
                        layerEdit.overlayPicker.setOpen(false);
                    },
                }}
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
