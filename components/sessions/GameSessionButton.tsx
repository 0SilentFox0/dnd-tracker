'use client';

import { useTranslations } from 'next-intl';
import { Play, Square } from 'lucide-react';

import { CallToolTile } from '@/components/call/CallToolTile';
import { Button } from '@/components/ui/button';
import { useCall } from '@/lib/hooks/call';
import { useConfirm } from '@/lib/hooks/common';
import {
    useActiveSession,
    useEndSession,
    useStartSession,
} from '@/lib/hooks/sessions';

export function GameSessionButton({ campaignId }: { campaignId: string }) {
    const t = useTranslations('session.button');

    const confirm = useConfirm();

    const { data } = useActiveSession(campaignId);

    const start = useStartSession(campaignId);

    const end = useEndSession(campaignId);

    const call = useCall();

    const session = data?.session ?? null;

    if (!data) return null;

    if (!session) {
        return (
            <Button
                variant="outline"
                className="dashboard-primary"
                disabled={start.isPending}
                onClick={() => {
                    if (!call.availability?.voice) return start.mutate();

                    const ready = start.mutateAsync();

                    ready.catch(() => undefined);
                    call.join({ ready });
                }}
            >
                <Play className="size-4" aria-hidden />
                {t('start')}
            </Button>
        );
    }

    const endSession = async () => {
        const ok = await confirm({
            title: t('endTitle'),
            description: t('endDescription'),
            confirmLabel: t('endConfirm'),
        });

        if (ok) end.mutate({ sessionId: session.id });
    };

    return (
        <>
            <CallToolTile variant="page" look="button" />
            <Button
                variant="outline"
                disabled={end.isPending}
                onClick={() => void endSession()}
            >
                <Square className="size-4" aria-hidden />
                {t('end')}
            </Button>
        </>
    );
}
