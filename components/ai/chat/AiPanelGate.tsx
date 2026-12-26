'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { KeyRound } from 'lucide-react';

import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import { Button } from '@/components/ui/button';
import type { AiThreadMode } from '@/lib/constants/platform/ai';
import type { useAiCredentials } from '@/lib/hooks/ai';

export function AiPanelGate({
    mode,
    credentialsQuery,
    state,
    children,
}: {
    mode: AiThreadMode;
    credentialsQuery: ReturnType<typeof useAiCredentials>['query'];
    state: { threadsLoading: boolean; connected: boolean; hasThread: boolean };
    children: ReactNode;
}) {
    const t = useTranslations('ai');

    if (credentialsQuery.isLoading || state.threadsLoading)
        return <LoadingState count={2} />;

    if (credentialsQuery.isError)
        return (
            <ErrorState
                error={credentialsQuery.error}
                onRetry={() => void credentialsQuery.refetch()}
            />
        );

    if (!state.connected)
        return (
            <EmptyState
                icon={KeyRound}
                title={t('panel.connect.title')}
                description={t('panel.connect.description')}
                action={
                    <Button asChild>
                        <Link href="/settings/ai">
                            {t('panel.connect.action')}
                        </Link>
                    </Button>
                }
            />
        );

    if (!state.hasThread)
        return (
            <EmptyState
                title={t('panel.noThreads', { mode: t(`modes.${mode}`) })}
            />
        );

    return children;
}
