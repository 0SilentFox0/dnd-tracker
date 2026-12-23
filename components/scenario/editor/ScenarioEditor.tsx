'use client';

import {
    type ReactNode,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import {
    type AcquaintanceDialogTarget,
    acquaintanceTargetFor,
    acquaintanceToolEnabled,
} from './acquaintance/acquaintance-target';
import { AcquaintanceDialog } from './acquaintance/AcquaintanceDialog';
import { SaveStatus } from './chrome/SaveStatus';
import { ScenarioToolbar } from './chrome/ScenarioToolbar';
import { PagePropertiesDialog } from './dialogs/PagePropertiesDialog';
import { EditorInspector } from './inspector/EditorInspector';
import { type CellColumn, ScenarioCell } from './rows/ScenarioCell';
import { ScenarioEditorSection } from './rows/ScenarioEditorSection';
import { SectionStructure } from './structure/SectionStructure';

import { ToastHost } from '@/components/common/shell/ToastHost';
import { HudButton } from '@/components/hud';
import { ScenarioLegend } from '@/components/scenario/book/ScenarioLegend';
import { Presence } from '@/components/ui/presence';
import {
    useConfirm,
    useCssVarHeight,
    useLastDefined,
    useSaveHotkey,
    useToasts,
} from '@/lib/hooks/common';
import {
    type EditorSlots,
    NO_EDITOR_SLOTS,
    useAutoMentionIndex,
    useEditorSections,
    useMentionSearch,
    useScenarioDraft,
    useScenarioPage,
} from '@/lib/hooks/scenario';
import { autoTagContent } from '@/lib/utils/scenario/auto-mentions';
import { scrollToSection } from '@/lib/utils/scenario/section-scroll';
import {
    updateRow,
    updateSection,
} from '@/lib/utils/scenario/structure';
import type { RevealRule, RichDoc, ScenarioPage } from '@/types/scenario';

type ActiveCell = {
    rowId: string;
    sectionId: string;
    column: CellColumn;
} | null;

type AcquaintanceSession = {
    target: AcquaintanceDialogTarget;
    range: { from: number; to: number };
};

/** Where the page wants the editor's side parts, and what it wants to hear back. */
export type EditorDesk = {
    slots: EditorSlots;
    sceneOrder?: number | null;
    onPickSection?: (id: string) => void;
    onActiveIndex?: (index: number) => void;
};

export function ScenarioEditor({
    campaignId,
    page,
    onExit,
    toolbarActions,
    desk,
    onDraftReady,
}: {
    campaignId: string;
    page: ScenarioPage;
    onExit: () => void;
    toolbarActions?: ReactNode;
    desk?: EditorDesk;
    onDraftReady?: (draft: {
        flush: () => Promise<boolean>;
        hasUnsavedChanges?: () => boolean;
        finish?: () => Promise<void>;
    }) => void;
}) {
    const t = useTranslations('scenario.editor');

    const tActions = useTranslations('common.actions');

    const draft = useScenarioDraft(campaignId, page);

    const searchMentions = useMentionSearch(campaignId);

    const { index: autoMentionIndex, refresh: refreshMentionNames } =
        useAutoMentionIndex(campaignId);

    const toasts = useToasts();

    const confirm = useConfirm();

    useSaveHotkey(() => void draft.flush());

    const sections = useEditorSections(draft);

    const slots = desk?.slots ?? NO_EDITOR_SLOTS;

    const activeIndex = draft.content.sections.findIndex(
        (s) => s.id === sections.activeId
    );

    const onActiveIndex = desk?.onActiveIndex;

    useEffect(() => {
        onActiveIndex?.(Math.max(activeIndex, 0));
    }, [onActiveIndex, activeIndex]);

    const { data: live = page } = useScenarioPage(campaignId, page.id);

    const [propsOpen, setPropsOpen] = useState(false);

    const [active, setActive] = useState<ActiveCell>(null);

    const [editor, setEditor] = useState<Editor | null>(null);

    const [acquaintance, setAcquaintance] =
        useState<AcquaintanceSession | null>(null);

    const shownAcquaintance = useLastDefined(acquaintance);

    const isHero = page.kind === 'hero';

    const onReady = useCallback((e: Editor | null) => setEditor(e), []);

    const toolbarRef = useRef<HTMLDivElement>(null);

    useCssVarHeight(toolbarRef, '--sb-toolbar-h');

    const removeWithConfirm = async (title: string, apply: () => void) => {
        if (
            await confirm({
                title,
                description: t('removeHint'),
                confirmLabel: tActions('delete'),
            })
        )
            apply();
    };

    const setReveal = (sectionId: string, rule: RevealRule) =>
        draft.setContent((c) => updateSection(c, sectionId, { reveal: rule }));

    const tagMatches = () => {
        if (!autoMentionIndex) return;

        const { content, count } = autoTagContent(
            draft.content,
            autoMentionIndex
        );

        if (count) draft.setContent(() => content);

        toasts.push({
            id: `auto-tag-${Date.now()}`,
            text: count ? t('autoTagDone', { count }) : t('autoTagNone'),
        });
    };

    const finishing = useRef(false);

    const finish = async () => {
        if (finishing.current) return;

        finishing.current = true;

        try {
            if (
                (await draft.flush()) ||
                (await confirm({
                    title: t('unsavedExit'),
                    confirmLabel: t('exit'),
                }))
            )
                onExit();
        } finally {
            finishing.current = false;
        }
    };

    const latestFinish = useRef(finish);

    useEffect(() => {
        latestFinish.current = finish;
    });

    useEffect(() => {
        onDraftReady?.({
            flush: draft.flush,
            hasUnsavedChanges: draft.hasUnsavedChanges,
            finish: () => latestFinish.current(),
        });
    }, [onDraftReady, draft.flush, draft.hasUnsavedChanges]);

    const openAcquaintance = async () => {
        if (!editor || !active) return;

        const session = acquaintanceTargetFor(editor, {
            pageId: page.id,
            sectionId: active.sectionId,
        });

        // the server checks the section exists in the saved page, so a just-added section must be saved first
        if (draft.hasUnsavedChanges() && !(await draft.flush())) return;

        setAcquaintance(session);
    };

    const insertAcquaintance = ({
        id,
        label,
    }: {
        id: string;
        label: string;
    }) => {
        if (!editor || !acquaintance) return;

        editor
            .chain()
            .focus()
            .insertContentAt(acquaintance.range, {
                type: 'mention',
                attrs: { id, label, type: 'acquaintance' },
            })
            .run();
        refreshMentionNames();
    };

    const renderCell = (
        sectionId: string,
        rowId: string,
        column: CellColumn,
        doc: RichDoc
    ) => (
        <ScenarioCell
            campaignId={campaignId}
            rowId={rowId}
            column={column}
            doc={doc}
            active={active?.rowId === rowId && active.column === column}
            mentions={{ search: searchMentions, autoIndex: autoMentionIndex }}
            handlers={{
                onActivate: () => {
                    setActive({ rowId, sectionId, column });
                    sections.pick(sectionId);
                },
                onReady,
                onChange: (next) =>
                    draft.setContent((c) =>
                        updateRow(c, sectionId, rowId, { [column]: next })
                    ),
            }}
        />
    );

    const sectionOps = {
        setContent: draft.setContent,
        confirmRemove: removeWithConfirm,
        renderCell,
        setReveal,
    };

    const addSection = () =>
        sections.add(isHero ? t('newChapter') : t('newSection'));

    const pickSection = (id: string) => {
        sections.pick(id);
        desk?.onPickSection?.(id);
        scrollToSection(id);
    };

    const inspected =
        draft.content.sections.find((s) => s.id === sections.activeId) ?? null;

    const barControls = (
        <>
            <SaveStatus
                state={draft.state}
                error={draft.error}
                onRetry={() => void draft.flush()}
                onReload={() => void draft.reload()}
                onRetain={draft.retainLocal}
            />
            <HudButton
                type="button"
                className="toggle is-primary"
                onClick={() => void finish()}
            >
                {t('done')}
            </HudButton>
        </>
    );

    return (
        <>
            {slots.bar && createPortal(barControls, slots.bar)}
            {slots.sections &&
                createPortal(
                    <SectionStructure
                        list={{
                            sections: draft.content.sections,
                            order: desk?.sceneOrder ?? null,
                        }}
                        activeId={sections.activeId}
                        on={{
                            pick: pickSection,
                            move: sections.move,
                            add: () => {
                                const id = addSection();

                                // closes the scenes drawer and expands the section
                                if (id) desk?.onPickSection?.(id);
                            },
                        }}
                    />,
                    slots.sections
                )}
            {slots.inspector &&
                createPortal(
                    <EditorInspector
                        campaignId={campaignId}
                        section={inspected}
                        rowId={
                            active && active.sectionId === inspected?.id
                                ? active.rowId
                                : null
                        }
                        draft={{
                            content: draft.content,
                            setContent: draft.setContent,
                        }}
                    />,
                    slots.inspector
                )}
            <div ref={toolbarRef} className="sb-toolbar-wrap">
                <ScenarioToolbar
                    editor={active ? editor : null}
                    onAcquaintance={
                        acquaintanceToolEnabled(page.kind)
                            ? () => void openAcquaintance()
                            : undefined
                    }
                />
                <div className="sb-toolbar" style={{ borderTop: 0 }}>
                    {!slots.bar && barControls}
                    <HudButton
                        type="button"
                        className="toggle"
                        disabled={!autoMentionIndex}
                        title={t('autoTagHint')}
                        onClick={tagMatches}
                    >
                        {t('autoTag')}
                    </HudButton>
                    <HudButton
                        type="button"
                        className="toggle"
                        onClick={() => setPropsOpen(true)}
                    >
                        {t('properties')}
                    </HudButton>
                    {toolbarActions}
                </div>
            </div>
            <header className="title">
                    {live.subtitle && <p>{live.subtitle}</p>}
                    <ScenarioLegend legend={draft.content.legend} />
                </header>
                <main
                    onFocusCapture={(e) => {
                        const id = (e.target as HTMLElement)
                            .closest('section')
                            ?.id.replace(/^sec-/, '');

                        if (id) sections.pick(id);
                    }}
                >
                    {draft.content.sections.map((s) => (
                        <ScenarioEditorSection
                            key={s.id}
                            campaignId={campaignId}
                            pageId={page.id}
                            section={s}
                            isHero={isHero}
                            ops={sectionOps}
                        />
                    ))}
                    <HudButton
                        type="button"
                        className="toggle sans"
                        style={{ marginTop: 40 }}
                        onClick={addSection}
                    >
                        {t('addSection')}
                    </HudButton>
                </main>
            <Presence show={!!acquaintance}>
                {(open) =>
                    shownAcquaintance && (
                        <AcquaintanceDialog
                            campaignId={campaignId}
                            target={shownAcquaintance.target}
                            sections={draft.content.sections.map(
                                ({ id, title }) => ({
                                    id,
                                    title,
                                })
                            )}
                            open={open}
                            onInsert={insertAcquaintance}
                            onClose={() => setAcquaintance(null)}
                        />
                    )
                }
            </Presence>
            <ToastHost toasts={toasts.toasts} onDismiss={toasts.dismiss} />
            <Presence show={propsOpen}>
                {(o) => (
                    <PagePropertiesDialog
                        open={o}
                        campaignId={campaignId}
                        page={live}
                        legend={draft.content.legend}
                        onLegend={(legend) =>
                            draft.setContent((c) => ({ ...c, legend }))
                        }
                        onClose={() => setPropsOpen(false)}
                    />
                )}
            </Presence>
        </>
    );
}
