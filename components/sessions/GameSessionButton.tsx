'use client';

import { useTranslations } from 'next-intl';
import { Play, Square } from 'lucide-react';

import { CallToolTile } from '@/components/call/CallToolTile';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useCall } from '@/lib/hooks/call';
import { useConfirm, useNow } from '@/lib/hooks/common';
import {
    useActiveSession,
    useEndSession,
    useStartSession,
} from '@/lib/hooks/sessions';

const formatElapsed = (startedAt: string, now: number): string => {
    const minutes = Math.max(
        0,
        Math.floor((now - Date.parse(startedAt)) / 60_000)
    );

    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};

export function GameSessionButton({ campaignId }: { campaignId: string }) {
    const t = useTranslations('session.button');

    const confirm = useConfirm();

    const { data } = useActiveSession(campaignId);

    const start = useStartSession(campaignId);

    const end = useEndSession(campaignId);

    const call = useCall();

    const session = data?.session ?? null;

    const now = useNow(60_000, !!session);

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
        <div className="flex flex-wrap items-center gap-2">
            <HudPill tone="accent">
                {t('live', { time: formatElapsed(session.startedAt, now) })}
            </HudPill>
            <CallToolTile variant="page" compact={false} />
            <Button
                variant="outline"
                disabled={end.isPending}
                onClick={() => void endSession()}
            >
                <Square className="size-4" aria-hidden />
                {t('end')}
            </Button>
        </div>
    );
}
