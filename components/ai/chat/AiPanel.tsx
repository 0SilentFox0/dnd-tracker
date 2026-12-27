'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import type { ComposerDraft } from './AiComposer';
import { AiPanelFrame, type AiPanelView } from './AiPanelFrame';
import { AiPanelGate } from './AiPanelGate';
import { AiPendingProposals } from './AiPendingProposals';
import { AiThreadChat, type RenderProposal } from './AiThreadChat';
import { AiThreadHeader } from './AiThreadHeader';

import { Button } from '@/components/ui/button';
import {
    type AiProvider,
    type AiThreadMode,
    LEGACY_THREAD_TITLE,
} from '@/lib/constants/platform/ai';
import {
    useAiCredentials,
    useAiProposals,
    useAiThreads,
} from '@/lib/hooks/ai';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { focusLabelOf } from '@/lib/utils/ai/focus';
import type { AiFocus } from '@/types/ai';
import type { ScenarioPage } from '@/types/campaign/scenario';

export type { RenderProposal };

interface AiPanelProps {
    campaignId: string;
    mode: AiThreadMode;
    focus: { value?: AiFocus; page?: ScenarioPage; onClear: () => void };
    proposals?: {
        data?: ReturnType<typeof useAiProposals>;
        render?: RenderProposal;
        showPending?: boolean;
        review?: ReactNode;
    };
    campaignName?: string;
    view?: AiPanelView;
    draft?: ComposerDraft;
    actions: { onClose: () => void };
}

export function AiPanel({
    campaignId,
    campaignName,
    view,
    mode,
    focus,
    proposals,
    draft,
    actions,
}: AiPanelProps) {
    const t = useTranslations('ai');

    const tr = useTranslator('ai');

    const { value: focusValue, page, onClear: onClearFocus } = focus;

    const {
        data: proposalData,
        render: renderProposal,
        showPending = false,
        review,
    } = proposals ?? {};

    const { query: credentialsQuery, credentials } = useAiCredentials();

    const {
        query: threadsQuery,
        threads: all,
        create,
        patch,
    } = useAiThreads(campaignId, page?.id);

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const threads = all.filter(
        (t) => t.mode === mode && (page || t.scenarioPageId === null)
    );

    const thread =
        threads.find((t) => t.id === selectedId) ?? threads[0] ?? null;

    const providers = credentials.map((c) => c.provider);

    const createThread = async () => {
        const provider = providers[0];

        if (!provider) return;

        const created = await create({
            mode,
            scenarioPageId: page?.id ?? null,
            provider,
        });

        if (created) setSelectedId(created.id);
    };

    const { refetch } = threadsQuery;

    const onFinish = () => {
        proposalData?.refresh();

        if (thread && (!thread.title || thread.title === LEGACY_THREAD_TITLE))
            void refetch();
    };

    return (
        <AiPanelFrame mode={mode} view={view} onClose={actions.onClose}>
            <div className="flex h-full min-h-0 flex-col gap-2">
                {campaignName && (
                    <h1 className="font-semibold">
                        {t('panel.heading', { name: campaignName })}
                    </h1>
                )}
                {!providers.length ? (
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t('thread.close')}
                            onClick={actions.onClose}
                        >
                            <X className="size-4" aria-hidden />
                        </Button>
                    </div>
                ) : null}
                {providers.length ? (
                    <AiThreadHeader
                        campaignId={campaignId}
                        threads={threads}
                        thread={thread}
                        providers={providers}
                        actions={{
                            onSelect: setSelectedId,
                            onCreate: createThread,
                            onChangeModel: (
                                provider: AiProvider,
                                model?: string
                            ) =>
                                thread && patch(thread.id, { provider, model }),
                            onClose: actions.onClose,
                        }}
                    />
                ) : null}
                {showPending &&
                !review &&
                renderProposal &&
                proposalData &&
                proposalData.pending.length ? (
                    <AiPendingProposals
                        pending={proposalData.pending}
                        render={renderProposal}
                    />
                ) : null}
                {review}
                <AiPanelGate
                    mode={mode}
                    credentialsQuery={credentialsQuery}
                    state={{
                        threadsLoading: threadsQuery.isLoading,
                        connected: providers.length > 0,
                        hasThread: thread !== null,
                    }}
                >
                    {thread && (
                        <AiThreadChat
                            campaignId={campaignId}
                            thread={thread}
                            focus={focusValue}
                            focusLabel={focusLabelOf(tr, page, focusValue)}
                            renderProposal={renderProposal}
                            draft={draft}
                            actions={{ onFinish, onClearFocus }}
                        />
                    )}
                </AiPanelGate>
            </div>
        </AiPanelFrame>
    );
}
