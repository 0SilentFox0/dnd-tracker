'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Images } from 'lucide-react';

import { ToastHost } from '@/components/common/shell/ToastHost';
import { EmptyState } from '@/components/common/states';
import { HudPage } from '@/components/hud/page';
import { SlideDialog } from '@/components/show/editor/SlideDialog';
import { AddSlidesMenu } from '@/components/show/editor/workspace/AddSlidesMenu';
import { DeckEditorHeader } from '@/components/show/editor/workspace/DeckEditorHeader';
import { SlideCanvas } from '@/components/show/editor/workspace/SlideCanvas';
import { SlideDropZone } from '@/components/show/editor/workspace/SlideDropZone';
import { SlideFilmstrip } from '@/components/show/editor/workspace/SlideFilmstrip';
import { SlideInspector } from '@/components/show/editor/workspace/SlideInspector';
import { useMediaQuery, useNotify } from '@/lib/hooks/common';
import {
    useDeck,
    useDeckEditor,
    useDeckEditorKeys,
    useDeckWorkspace,
    useShowControl,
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

    const drop = useSlideFileDrop({
        count: editor.draft.slides.length,
        busy: editor.upload.progress !== null,
        addFiles: editor.upload.addFiles,
        notify,
    });

    const wide = useMediaQuery('(min-width: 1024px)');

    const [dialogId, setDialogId] = useState<string | null>(null);

    const { draft, dispatch, dirty, saving } = editor;

    const { selected, selectedId, index } = workspace;

    const dialogIndex = draft.slides.findIndex((s) => s.id === dialogId);

    const dialogSlide =
        dialogIndex === -1
            ? null
            : { slide: draft.slides[dialogIndex], index: dialogIndex };

    const canSave = dirty && !saving && !!draft.title.trim();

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

    const startShow = async () => {
        if (dirty && !(await editor.save())) return;

        if (await control.send({ action: 'open', deckId: deck.id }))
            router.push(`/campaigns/${campaignId}/show`);
    };

    const choose = (id: string) => {
        workspace.select(id);

        if (!wide) setDialogId(id);
    };

    return (
        <HudPage width="wide">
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
            <div className="flex flex-col gap-4" data-tour="show.editor">
                <SlideDropZone drop={drop}>
                    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
                        {selected ? (
                            <SlideCanvas
                                slide={selected}
                                index={index}
                                count={draft.slides.length}
                                onStep={workspace.step}
                            />
                        ) : (
                            <EmptyState
                                icon={Images}
                                title={t('deckEditor.emptyTitle')}
                                description={t('deckEditor.emptyDescription')}
                            />
                        )}
                        {wide && (
                            <aside className="ds-panel max-h-[70vh] overflow-y-auto rounded-xl p-3">
                                <SlideInspector
                                    campaignId={campaignId}
                                    slide={
                                        selected ? { slide: selected, index } : null
                                    }
                                    revision={editor.revision}
                                    actions={{ dispatch, close: () => undefined }}
                                    variant="panel"
                                />
                            </aside>
                        )}
                    </div>
                    <SlideFilmstrip
                        slides={draft.slides}
                        selectedId={selectedId}
                        actions={{
                            select: workspace.select,
                            open: choose,
                            dispatch,
                            remove: workspace.removeWithUndo,
                        }}
                        add={
                            <AddSlidesMenu
                                campaignId={campaignId}
                                upload={editor.upload}
                                count={draft.slides.length}
                                onTextAdded={choose}
                            />
                        }
                    />
                </SlideDropZone>
            </div>
            <SlideDialog
                campaignId={campaignId}
                slide={dialogSlide}
                actions={{ dispatch, close: () => setDialogId(null) }}
            />
            <ToastHost
                toasts={workspace.toasts}
                onDismiss={workspace.dismissToast}
            />
        </HudPage>
    );
}
