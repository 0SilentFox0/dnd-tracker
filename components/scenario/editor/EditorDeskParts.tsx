'use client';

import type { ComponentProps, ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { CoverPicker } from './chrome/CoverPicker';
import {
    type InspectorDraft,
    EditorInspector,
    type InspectorProps,
} from './inspector/EditorInspector';
import { SectionStructure } from './structure/SectionStructure';

import type { EditorSlots, PageForm } from '@/lib/hooks/scenario';
import { setCover } from '@/lib/utils/scenario/structure';
import type { ScenarioContent, ScenarioPage } from '@/types/scenario';

/** The editor's parts that sit in the page around it, each only while its slot is on screen. */
export function EditorDeskParts({
    campaignId,
    page,
    slots,
    bar,
    structure,
    inspected,
    draft,
    pageForm,
}: {
    campaignId: string;
    page: ScenarioPage;
    slots: EditorSlots;
    bar: ReactNode;
    structure: ComponentProps<typeof SectionStructure>;
    inspected: Pick<InspectorProps, 'section' | 'number' | 'rowId'>;
    draft: InspectorDraft;
    pageForm: PageForm;
}) {
    const { content, setContent, flush, hold } = draft;

    // flushed at once: the banner reads the saved page, not the draft
    const changeCover = (cover: ScenarioContent['cover']) => {
        setContent((c) => setCover(c, cover));
        void flush();
    };

    return (
        <>
            {slots.bar && createPortal(bar, slots.bar)}
            {slots.sections &&
                createPortal(
                    <SectionStructure {...structure} />,
                    slots.sections
                )}
            {slots.inspector &&
                createPortal(
                    <EditorInspector
                        campaignId={campaignId}
                        page={page}
                        {...inspected}
                        draft={{ content, setContent, flush, hold }}
                        pageForm={pageForm}
                    />,
                    slots.inspector
                )}
            {slots.banner &&
                createPortal(
                    <CoverPicker
                        campaignId={campaignId}
                        pageId={page.id}
                        cover={content.cover}
                        onChange={changeCover}
                    />,
                    slots.banner
                )}
        </>
    );
}
