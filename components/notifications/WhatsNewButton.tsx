'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Gift } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { WhatsNewDialog } from '@/components/onboarding/WhatsNewDialog';
import { useWhatsNew } from '@/lib/hooks/onboarding';

export function WhatsNewButton() {
    const t = useTranslations('common.notificationCenter');

    const [open, setOpen] = useState(false);

    const { unseen } = useWhatsNew();

    const label =
        unseen.length > 0
            ? t('whatsNewCount', { count: unseen.length })
            : t('whatsNewRead');

    return (
        <>
            <HudIconButton
                className="relative"
                aria-label={label}
                title={label}
                onClick={() => setOpen(true)}
            >
                <Gift className="size-5" />
                {unseen.length > 0 && (
                    <span
                        data-testid="whats-new-count"
                        className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-hud-accent px-1 text-sm leading-4 text-hud-accent-ink"
                    >
                        {unseen.length}
                    </span>
                )}
            </HudIconButton>
            <WhatsNewDialog open={open} onOpenChange={setOpen} />
        </>
    );
}
