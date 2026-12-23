'use client';

import { useTranslations } from 'next-intl';

import { useNow } from '@/lib/hooks/common';
import { useActiveSession } from '@/lib/hooks/sessions';
import { formatClock } from '@/lib/utils/sessions/elapsed';

// separate component: only it re-renders on the 1 s tick
function LiveClock({ startedAt }: { startedAt: string }) {
    const t = useTranslations('scenarioDesk.panel');

    const now = useNow(1000);

    return (
        <span className="sd-sess">
            {t('live', { time: formatClock(startedAt, now) })}
        </span>
    );
}

export function SessionHead({ campaignId }: { campaignId: string }) {
    const t = useTranslations('scenarioDesk.panel');

    const session = useActiveSession(campaignId).data?.session;

    return (
        <div className="sd-sidehead">
            {session ? (
                <LiveClock startedAt={session.startedAt} />
            ) : (
                <span className="sd-sess" data-off>
                    {t('noSession')}
                </span>
            )}
        </div>
    );
}
