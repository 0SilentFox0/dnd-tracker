'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { ToastHost } from '@/components/common/shell/ToastHost';
import { HudIconButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';
import { useCall } from '@/lib/hooks/call';
import { useSessionLiveNotice } from '@/lib/hooks/sessions';

export function SessionLiveNotice({ campaignId }: { campaignId: string }) {
    const t = useTranslations('common.sessionNotice');

    const call = useCall();

    const { live, dismiss, toasts, dismissToast } = useSessionLiveNotice(
        campaignId,
        { canJoin: !!call.availability?.voice, onJoin: () => call.join() }
    );

    return (
        <>
            {live && (
                <div className="fixed top-14 right-4 z-40 flex items-center gap-1">
                    <HudPill tone="accent">{t('live')}</HudPill>
                    <HudIconButton
                        size="sm"
                        aria-label={t('dismiss')}
                        onClick={dismiss}
                    >
                        <X className="size-4" aria-hidden />
                    </HudIconButton>
                </div>
            )}
            <ToastHost toasts={toasts} onDismiss={dismissToast} />
        </>
    );
}
