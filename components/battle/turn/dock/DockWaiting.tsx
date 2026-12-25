'use client';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Hourglass } from 'lucide-react';

import { useSceneSlot } from '@/components/battle/scene/layout/SceneSlots';
import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import { useHudBlock } from '@/lib/hooks/battle';

export function DockWaiting({ name }: { name: string }) {
    const t = useTranslations('battle.dock');

    const slot = useSceneSlot('dock');

    const { collapsed, toggle } = useHudBlock('dock');

    if (!slot) return null;

    const label = t('waiting', { name });

    if (collapsed)
        return createPortal(
            <HudButton
                type="button"
                aria-label={label}
                title={label}
                onClick={toggle}
                className={`${HUD_FRAME_PANEL} pointer-events-auto flex size-12 items-center justify-center self-end`}
            >
                <Hourglass className="size-5" aria-hidden />
            </HudButton>,
            slot
        );

    return createPortal(
        <div
            role="status"
            className={`${HUD_FRAME_PANEL} pointer-events-auto self-end px-6 py-3`}
        >
            <span className="hud-sc text-base tracking-[.08em]">
                {label}
            </span>
        </div>,
        slot
    );
}
