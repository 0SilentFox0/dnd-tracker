'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';

import { BLOCK_ICONS } from './block-icons';
import { PREVIEW_CONTENT } from './preview-content';

import '@/components/battle/hud/battle-hud.css';
import '@/components/battle/hud/hud-grid.css';
import { HudBlock } from '@/components/battle/scene/layout/HudBlock';
import { FoldedPanels } from '@/components/common/hud-grid/FoldedPanels';
import { HudSlotContext } from '@/components/common/hud-grid/hud-slot-context';
import { HudSlot } from '@/components/common/hud-grid/HudSlot';
import { BlockFrame } from '@/components/interface-editor/stage/BlockFrame';
import { useHudBlock } from '@/lib/hooks/battle';
import { baseOf, isCopy, keyName } from '@/lib/utils/common/hud-layout';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    HudBlockId,
    HudBlockKey,
    HudZone,
} from '@/types/battle/interface';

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
function BlockPreviewBase({
    id: key,
    zone,
    size,
    look,
    standard,
    panels,
}: {
    id: HudBlockKey;
    zone: HudZone;
    size: { w: number; h: number };
    look: Parameters<typeof HudSlot>[0]['look'];
    /** nothing is stored: the battle draws its own screen, not the grid */
    standard: boolean;
    /** what the menu's panels tile would open in battle */
    panels: readonly HudBlockKey[];
}) {
    const t = useTranslations('battleInterface');

    const id = baseOf<HudBlockId>(key);

    const content = PREVIEW_CONTENT[id];

    // the DM sees their own folded blocks, as they will in battle
    const folded = useHudBlock(key, true).collapsed && !OWN_FOLD.includes(id);

    const tile = id === 'menu' && panels.length > 0;

    const block = folded ? (
        <HudBlock block={key} edge="top" ignoreAll>
            {null}
        </HudBlock>
    ) : content ? (
        content(isCopy(key))
    ) : (
        <Frame id={id} />
    );

    return (
        <div data-hud-grid="" data-preview={key} inert>
            <HudSlot
                id={key}
                zone={zone}
                px={{ x: 0, y: 0, ...size }}
                look={look}
                row={tile}
            >
                {standard && SIZED_BY_SLOT.includes(id) ? (
                    <HudSlotContext value={null}>{block}</HudSlotContext>
                ) : (
                    block
                )}
                {tile && (
                    <FoldedPanels
                        ids={panels}
                        open={null}
                        onPick={() => {}}
                        nameOf={(other) =>
                            keyName<HudBlockId>(
                                other,
                                (own) => t(`blocks.${own}`),
                                (name) => t('copyName', { name })
                            )
                        }
                        label={t('panels.button')}
                    />
                )}
            </HudSlot>
        </div>
    );
}

/** Props are plain data: skipped while a drag re-renders the editor */
export const BlockPreview = memo(BlockPreviewBase, jsonEqual);
