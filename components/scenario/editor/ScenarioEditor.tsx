'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { acquaintanceToolEnabled } from './acquaintance/acquaintance-target';
import { AcquaintanceDialog } from './acquaintance/AcquaintanceDialog';
import { useAcquaintanceTool } from './acquaintance/useAcquaintanceTool';
import { SaveStatus } from './chrome/SaveStatus';
import { ScenarioToolbar } from './chrome/ScenarioToolbar';
import { EditorSections } from './rows/EditorSections';
import { useStructureOps } from './structure/useStructureOps';
import { EditorDeskParts } from './EditorDeskParts';
import { useAutoTag } from './useAutoTag';
import { useEditorCell } from './useEditorCell';
import { type EditorHandle, useEditorFinish } from './useEditorFinish';

import { ToastHost } from '@/components/common/shell/ToastHost';
import { HudButton } from '@/components/hud';
import { ScenarioLegend } from '@/components/scenario/book/ScenarioLegend';
import { Presence } from '@/components/ui/presence';
import {
    useCssVarHeight,
    useSaveHotkey,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import {
    type EditorSlots,
    type FormCarry,
    NO_EDITOR_SLOTS,
    useAutoMentionIndex,
    useEditorSections,
    useMentionSearch,
    usePageForm,
    useScenarioDraft,
    useScenarioPage,
} from '@/lib/hooks/scenario';
import { sectionNumber } from '@/lib/utils/scenario/numbering';
import type { ScenarioPage } from '@/types/campaign/scenario';

/** Where the page wants the editor's side parts, and what it wants to hear back. */
export type EditorDesk = {
    slots: EditorSlots;
    sceneOrder?: number | null;
    onPickSection?: (id: string) => void;
    onActiveIndex?: (index: number) => void;
    formCarry?: FormCarry;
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
    onDraftReady?: (draft: EditorHandle) => void;
}) {
    const t = useTranslations('scenario.editor');

    const draft = useScenarioDraft(campaignId, page);

    const searchMentions = useMentionSearch(campaignId);

    const { index: autoMentionIndex, refresh: refreshMentionNames } =
        useAutoMentionIndex(campaignId);

    const autoTag = useAutoTag(draft, autoMentionIndex);

    useSaveHotkey(() => void draft.flush());

    const nav = useEditorSections(draft);

    const { sections, legend } = draft.content;

    const slots = desk?.slots ?? NO_EDITOR_SLOTS;

    const sceneOrder = desk?.sceneOrder ?? null;

    const activeIndex = sections.findIndex((s) => s.id === nav.activeId);

    const inspected = sections.find((s) => s.id === nav.activeId) ?? null;

    const onActiveIndex = desk?.onActiveIndex;

    useEffect(() => {
        onActiveIndex?.(Math.max(activeIndex, 0));
    }, [onActiveIndex, activeIndex]);

    const { data: live = page } = useScenarioPage(campaignId, page.id);

    const pageForm = usePageForm(live, legend, desk?.formCarry);

    useUnsavedChangesGuard(pageForm.dirty);

    const cell = useEditorCell({
        setContent: draft.setContent,
        onPick: nav.pick,
        mentions: { search: searchMentions, autoIndex: autoMentionIndex },
    });

    const { active } = cell;

    const acquaintance = useAcquaintanceTool({
        cell,
        pageId: page.id,
        draft,
        onInserted: refreshMentionNames,
    });

    const { target } = acquaintance;

    const toolbarRef = useRef<HTMLDivElement>(null);

    useCssVarHeight(toolbarRef, '--sb-toolbar-h');

    const finish = useEditorFinish(draft, {
        formDirty: pageForm.dirty,
        onExit,
        onDraftReady,
    });

    const structure = useStructureOps(nav, {
        isHero: page.kind === 'hero',
        onPickSection: desk?.onPickSection,
    });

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
            <EditorDeskParts
                campaignId={campaignId}
                page={live}
                slots={slots}
                bar={barControls}
                structure={{
                    sections: nav.outline,
                    order: sceneOrder,
                    activeId: nav.activeId,
                    on: structure.ops,
                }}
                inspected={{
                    section: inspected,
                    number: sceneOrder
                        ? sectionNumber(sceneOrder, activeIndex)
                        : String(activeIndex + 1),
                    rowId:
                        active && active.sectionId === inspected?.id
                            ? active.rowId
                            : null,
                    pageForm,
                }}
                draft={draft}
            />
            <div ref={toolbarRef} className="sb-toolbar-wrap">
                <ScenarioToolbar
                    editor={active ? cell.editor : null}
                    onAcquaintance={
                        acquaintanceToolEnabled(page.kind)
                            ? () => void acquaintance.start()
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
                        onClick={autoTag.run}
                    >
                        {t('autoTag')}
                    </HudButton>
                    {toolbarActions}
                </div>
            </div>
            <header className="title">
                {live.subtitle && <p>{live.subtitle}</p>}
                <ScenarioLegend legend={legend} />
            </header>
            <EditorSections
                campaignId={campaignId}
                sections={sections}
                order={sceneOrder}
                cell={cell}
                on={{ pick: nav.pick, add: structure.addSection }}
            />
            <Presence show={acquaintance.isOpen}>
                {(open) =>
                    target && (
                        <AcquaintanceDialog
                            campaignId={campaignId}
                            target={target}
                            sections={sections.map(({ id, title }) => ({
                                id,
                                title,
                            }))}
                            open={open}
                            onInsert={acquaintance.insert}
                            onClose={acquaintance.close}
                        />
                    )
                }
            </Presence>
            <ToastHost toasts={autoTag.toasts} onDismiss={autoTag.dismiss} />
        </>
    );
}
