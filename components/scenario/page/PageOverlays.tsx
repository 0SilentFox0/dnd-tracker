'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';

import { DeskKeysDialog } from '@/components/scenario/desk/DeskKeysDialog';
import { DeskSheets } from '@/components/scenario/desk/DeskSheets';
import { VersionsDialog } from '@/components/scenario/editor/dialogs/VersionsDialog';
import { Presence } from '@/components/ui/presence';
import type { RightSheet, useScenarioPageAi } from '@/lib/hooks/scenario';
import { closestBook } from '@/lib/utils/scenario/sheet-focus';
import type { ScenarioPage } from '@/types/campaign/scenario';

const ScenarioAiPanel = dynamic(
    () =>
        import('@/components/scenario/page/ScenarioAiPanel').then(
            (m) => m.ScenarioAiPanel
        ),
    { ssr: false }
);

type Dialog = { open: boolean; onOpenChange: (open: boolean) => void };

/** Everything that opens over the page; the sheets are contained in the book around it. */
export function PageOverlays({
    campaignId,
    page,
    ai,
    sheet,
    keys,
    versions,
}: {
    campaignId: string;
    page: ScenarioPage;
    ai: ReturnType<typeof useScenarioPageAi>;
    sheet: { open: RightSheet | null; onClose: (name: RightSheet) => void };
    keys: Dialog;
    versions: Dialog;
}) {
    const [book, setBook] = useState<HTMLElement | null>(null);

    const bookRef = useCallback(
        (el: HTMLElement | null) => setBook(closestBook(el)),
        []
    );

    return (
        <>
            <span ref={bookRef} hidden />
            <DeskKeysDialog {...keys} />
            <DeskSheets
                campaignId={campaignId}
                pageId={page.id}
                sheets={{ ...sheet, container: book }}
            />
            <Presence show={ai.isOpen}>
                {(o) => (
                    <ScenarioAiPanel
                        sheet={{
                            open: o,
                            container: book,
                            onClose: ai.close,
                        }}
                        campaignId={campaignId}
                        mode={ai.mode}
                        page={page}
                        focus={{ value: ai.focus, onClear: ai.clearFocus }}
                        proposals={{
                            data: ai.proposals,
                            showPending: ai.pendingShown,
                        }}
                    />
                )}
            </Presence>
            <Presence show={versions.open}>
                {(o) => (
                    <VersionsDialog
                        campaignId={campaignId}
                        pageId={page.id}
                        open={o}
                        onOpenChange={versions.onOpenChange}
                        onRestored={() => {}}
                    />
                )}
            </Presence>
        </>
    );
}
