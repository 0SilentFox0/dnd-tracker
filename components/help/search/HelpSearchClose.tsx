'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { searchWindow } from '@/lib/hooks/help';

export function HelpSearchClose() {
    const t = useTranslations('common.ui');

    return (
        <HudIconButton
            size="md"
            tone="muted"
            aria-label={t('close')}
            onClick={searchWindow.close}
            className="rounded-lg"
        >
            <X className="size-4" aria-hidden />
        </HudIconButton>
    );
}
