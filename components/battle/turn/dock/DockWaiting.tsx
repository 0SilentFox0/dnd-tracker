'use client';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Hourglass } from 'lucide-react';

import { useSceneSlot } from '@/components/battle/scene/layout/SceneSlots';
import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import { useHudBlock } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

export function DockWaiting({ name }: { name: string }) {
    const t = useTranslations('battle.dock');

    const slot = useSceneSlot('dock');

    const { collapsed, toggle } = useHudBlock('dock');

    if (!slot) return null;

    const label = t('waiting', { name });

    return createPortal(
        <div
            role="status"
            className={cn(
                'pointer-events-auto self-end',
                !collapsed && `${HUD_FRAME_PANEL} px-6 py-3`
            )}
        >
            {collapsed ? (
                <HudButton
                    type="button"
                    aria-expanded={false}
                    title={label}
                    onClick={toggle}
                    className={`${HUD_FRAME_PANEL} flex size-12 items-center justify-center`}
                >
                    <Hourglass className="size-5" aria-hidden />
                    <span className="sr-only">{label}</span>
                </HudButton>
            ) : (
                <span className="hud-sc text-base tracking-[.08em]">
                    {label}
                </span>
            )}
        </div>,
        slot
    );
}
