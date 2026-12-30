'use client';

import { useTranslations } from 'next-intl';
import { Phone } from 'lucide-react';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { HUD_FRAME_PANEL } from '@/components/hud';
import { cn } from '@/lib/utils';

/** The call block: a button in a small slot, the room in a large one */
export function CallSample() {
    const t = useTranslations('interfaceEditor.preview');

    const box = useHudSlot();

    const room = !!box && box.px.w >= 220 && box.px.h >= 120;

    return (
        <div
            className={cn(
                HUD_FRAME_PANEL,
                'flex max-h-full max-w-full flex-col items-center justify-center gap-1 p-2 text-center',
                room && 'aspect-video w-full'
            )}
        >
            <Phone className="size-6 shrink-0 text-hud-accent" aria-hidden />
            <span className="text-xs leading-tight text-hud-muted">
                {t('call')}
            </span>
        </div>
    );
}
