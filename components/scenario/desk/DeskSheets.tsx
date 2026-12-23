'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { SceneEntities } from './SceneEntities';

import { ScenarioSummaryPanel } from '@/components/scenario/page/ScenarioSummaryPanel';
import { Presence } from '@/components/ui/presence';
import { SideSheet } from '@/components/ui/side-sheet';
import type { RightSheet } from '@/lib/hooks/scenario';
import { openerOrBar } from '@/lib/utils/scenario/sheet-focus';

type Props = {
    campaignId: string;
    pageId: string;
    sheets: {
        open: RightSheet | null;
        onClose: (name: RightSheet) => void;
        container: HTMLElement | null;
    };
};

// a menu returns focus to its trigger after the sheet is up, which must not dismiss it
const keepOnFocusOutside = (e: Event) => {
    if (e.type.includes('focusOutside')) e.preventDefault();
};

export function DeskSheets({ campaignId, pageId, sheets }: Props) {
    const t = useTranslations('scenarioDesk');

    const ts = useTranslations('scenario.summary');

    const sheet = (name: RightSheet, title: string, body: () => ReactNode) => (
        <Presence show={sheets.open === name}>
            {(open) => (
                <SideSheet
                    workbench
                    returnFocus={openerOrBar(sheets.container)}
                    container={sheets.container}
                    open={open}
                    onOpenChange={(o) => !o && sheets.onClose(name)}
                    onInteractOutside={keepOnFocusOutside}
                    title={title}
                    closeLabel={t('sheet.close')}
                >
                    {body()}
                </SideSheet>
            )}
        </Presence>
    );

    return (
        <>
            {sheet('entities', t('entities.title'), () => (
                <SceneEntities campaignId={campaignId} pageId={pageId} />
            ))}
            {sheet('summary', ts('title'), () => (
                <ScenarioSummaryPanel campaignId={campaignId} pageId={pageId} />
            ))}
        </>
    );
}
