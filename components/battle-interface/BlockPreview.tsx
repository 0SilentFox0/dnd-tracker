'use client';

import { useTranslations } from 'next-intl';

import { BLOCK_ICONS } from './block-icons';
import { PREVIEW_CONTENT } from './preview-content';

import '@/components/battle/hud/battle-hud.css';
import '@/components/battle/hud/hud-grid.css';
import { HudBlock } from '@/components/battle/scene/layout/HudBlock';
import { HudSlotContext } from '@/components/common/hud-grid/hud-slot-context';
import { HudSlot } from '@/components/common/hud-grid/HudSlot';
import { BlockFrame } from '@/components/interface-editor/stage/BlockFrame';
import { useHudBlock } from '@/lib/hooks/battle';
import type { HudBlockId, HudZone } from '@/types/battle/interface';

function Frame({ id }: { id: HudBlockId }) {
    const t = useTranslations('battleInterface.blocks');

    return <BlockFrame icon={BLOCK_ICONS[id]} name={t(id)} />;
}

// these draw their own folded form
const OWN_FOLD: readonly HudBlockId[] = ['hero', 'dock', 'tools'];

// these size themselves by their slot, which the battle without a layout does not have
const SIZED_BY_SLOT: readonly HudBlockId[] = [
    'hero',
    'dock',
    'topbar',
    'initiative',
];

/** The block as the battle draws it, inside a slot of the same pixels; must sit in a `BattleSceneProvider` */
export function BlockPreview({
    id,
    zone,
    size,
    look,
    standard,
}: {
    id: HudBlockId;
    zone: HudZone;
    size: { w: number; h: number };
    look: Parameters<typeof HudSlot>[0]['look'];
    /** nothing is stored: the battle draws its own screen, not the grid */
    standard: boolean;
}) {
    const content = PREVIEW_CONTENT[id];

    // the DM sees their own folded blocks, as they will in battle
    const folded = useHudBlock(id, true).collapsed && !OWN_FOLD.includes(id);

    const block = folded ? (
        <HudBlock block={id} edge="top" ignoreAll>
            {null}
        </HudBlock>
    ) : content ? (
        content()
    ) : (
        <Frame id={id} />
    );

    return (
        <div data-hud-grid="" data-preview={id} inert>
            <HudSlot
                id={id}
                zone={zone}
                px={{ x: 0, y: 0, ...size }}
                look={look}
            >
                {standard && SIZED_BY_SLOT.includes(id) ? (
                    <HudSlotContext value={null}>{block}</HudSlotContext>
                ) : (
                    block
                )}
            </HudSlot>
        </div>
    );
}
