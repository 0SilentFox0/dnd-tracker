'use client';

import { useTranslations } from 'next-intl';

import { BLOCK_ICONS } from './block-icons';
import { PREVIEW_CONTENT } from './preview-content';

import '@/components/battle/hud/battle-hud.css';
import '@/components/battle/hud/hud-grid.css';
import { HudSlot } from '@/components/battle/scene/layout/grid/HudSlot';
import type { HudBlockId, HudZone } from '@/types/battle/interface';

function Frame({ id }: { id: HudBlockId }) {
    const t = useTranslations('battleInterface.blocks');

    const Icon = BLOCK_ICONS[id];

    return (
        <div className="flex size-full flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-hud-rule bg-hud-panel text-hud-muted">
            <Icon className="size-7" aria-hidden />
            <span className="max-w-full truncate px-1 text-lg">{t(id)}</span>
        </div>
    );
}

/** The block as the battle draws it, inside a slot of the same pixels; must sit in a `BattleSceneProvider` */
export function BlockPreview({
    id,
    zone,
    size,
}: {
    id: HudBlockId;
    zone: HudZone;
    size: { w: number; h: number };
}) {
    const content = PREVIEW_CONTENT[id];

    return (
        <div data-hud-grid="" data-preview={id} inert>
            <HudSlot id={id} zone={zone} px={{ x: 0, y: 0, ...size }}>
                {content ? content(size) : <Frame id={id} />}
            </HudSlot>
        </div>
    );
}
