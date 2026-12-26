'use client';

import type { CSSProperties } from 'react';
import { useTranslations } from 'next-intl';

import { AiPanel, AiProposalCard, AiResizeHandle } from '@/components/ai';
import { AssistantReview } from '@/components/ai/assistant/AssistantReview';
import { SideSheet } from '@/components/ui/side-sheet';
import type { AiThreadMode } from '@/lib/constants/platform/ai';
import { useAiPanelWidth,type useAiProposals } from '@/lib/hooks/ai';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import { openerOrBar } from '@/lib/utils/scenario/sheet-focus';
import type { AiFocus } from '@/types/ai';
import type { ScenarioPage } from '@/types/campaign/scenario';

type Props = {
    campaignId: string;
    mode: AiThreadMode;
    page: ScenarioPage;
    focus: { value: AiFocus | undefined; onClear: () => void };
    proposals: {
        data: ReturnType<typeof useAiProposals>;
        showPending: boolean;
    };
    sheet: {
        open: boolean;
        container: HTMLElement | null;
        onClose: () => void;
    };
};

export function ScenarioAiPanel({
    campaignId,
    mode,
    page,
    focus,
    proposals,
    sheet,
}: Props) {
    const { open, container, onClose } = sheet;

    const { data } = proposals;

    const t = useTranslations('ai');

    const desktop = useMediaQuery(DESKTOP_QUERY);

    const panel = useAiPanelWidth();

    const chat = (
        <AiPanel
            campaignId={campaignId}
            mode={mode}
            view={{ open, embedded: desktop }}
            focus={{ value: focus.value, page, onClear: focus.onClear }}
            proposals={{
                data,
                showPending: proposals.showPending,
                review: <AssistantReview campaignId={campaignId} />,
                render: (id, { send }) => {
                    const proposal = data.byId(id);

                    if (!proposal) return null;

                    const onRedo = () =>
                        send?.(
                            `The proposal "${proposal.summary}" is outdated: re-read the page and propose it again.`
                        );

                    return (
                        <AiProposalCard
                            campaignId={campaignId}
                            proposal={proposal}
                            busy={data.isApplying}
                            actions={{
                                onApply: () => data.apply(id),
                                onReject: () => data.reject(id),
                                onRedo,
                            }}
                        />
                    );
                },
            }}
            actions={{ onClose }}
        />
    );

    // on phones the panel is its own bottom dialog
    if (!desktop) return chat;

    return (
        <SideSheet
            workbench
            returnFocus={openerOrBar(container)}
            container={container}
            open={open}
            onOpenChange={(o) => !o && onClose()}
            onInteractOutside={(e) => e.preventDefault()}
            // closing drops the unsent prompt: only Escape from inside counts
            onEscapeKeyDown={(e) => {
                const from = e.target as Partial<Element> | null;

                if (!from?.closest?.('[data-slot="side-sheet"][data-side="right"]'))
                    e.preventDefault();
            }}
            title={t(`modes.${mode}`)}
            style={
                {
                    '--ai-panel-w': `${panel.width}px`,
                    width: 'min(var(--ai-panel-w), 100vw)',
                } as CSSProperties
            }
        >
            <AiResizeHandle panel={panel} />
            {chat}
        </SideSheet>
    );
}
