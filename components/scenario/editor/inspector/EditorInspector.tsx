'use client';

import { useTranslations } from 'next-intl';

import { PagePanel } from './PagePanel';
import { SectionPanel } from './SectionPanel';

import type { PageForm } from '@/lib/hooks/scenario';
import type {
    ScenarioContent,
    ScenarioPage,
    ScenarioSection,
} from '@/types/campaign/scenario';

export type InspectorDraft = {
    content: ScenarioContent;
    setContent: (fn: (c: ScenarioContent) => ScenarioContent) => void;
    flush: () => Promise<boolean>;
    hold: <T extends { version: number }>(
        completesScene: boolean,
        task: () => Promise<T>
    ) => Promise<T>;
};

export type InspectorProps = {
    campaignId: string;
    page: ScenarioPage;
    /** The inspected section, `null` on a page without sections. */
    section: ScenarioSection | null;
    number: string;
    /** The focused row, only while it belongs to the inspected section. */
    rowId: string | null;
    draft: InspectorDraft;
    pageForm: PageForm;
};

export function EditorInspector({
    campaignId,
    page,
    section,
    number,
    rowId,
    draft,
    pageForm,
}: InspectorProps) {
    const t = useTranslations('scenarioDesk.inspector');

    return (
        <div
            className="sd-ctx"
            data-testid="scenario-inspector"
            data-section={section?.id}
            data-row={rowId ?? undefined}
        >
            {section ? (
                <SectionPanel
                    key={section.id}
                    campaignId={campaignId}
                    page={{ id: page.id, kind: page.kind }}
                    target={{ section, number, rowId }}
                    setContent={draft.setContent}
                />
            ) : (
                <p className="sd-panel sd-field-empty">{t('empty')}</p>
            )}
            <PagePanel
                campaignId={campaignId}
                page={page}
                draft={draft}
                form={pageForm}
            />
        </div>
    );
}
