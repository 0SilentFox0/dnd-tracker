'use client';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { useSceneSlot } from '@/components/battle/scene/layout/SceneSlots';
import { HUD_FRAME_PANEL } from '@/components/hud';

export function DockWaiting({ name }: { name: string }) {
    const t = useTranslations('battle.dock');

    const slot = useSceneSlot('dock');

    if (!slot) return null;

    return createPortal(
        <div
            role="status"
            className={`${HUD_FRAME_PANEL} pointer-events-auto self-end px-6 py-3`}
        >
            <span className="hud-sc text-base tracking-[.08em]">
                {t('waiting', { name })}
            </span>
        </div>,
        slot
    );
}
