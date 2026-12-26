'use client';

import { useState } from 'react';

import { cellOf, nearestZone } from './stage-math';
import { StageBlocks } from './StageBlocks';
import { StageResize } from './StageResize';
import { ZoneMarkers } from './ZoneMarkers';

import { BattleSceneProvider } from '@/components/battle/scene/BattleSceneProvider';
import { HudSlotTargetsContext } from '@/components/battle/scene/layout/grid/hud-slot-context';
import {
    type LayoutEditor,
    usePreviewScene,
} from '@/lib/hooks/battle-interface';
import { useElementSize } from '@/lib/hooks/common';
import {
    HUD_PADDING_PX,
    resizeBlock,
    zoneRect,
} from '@/lib/utils/battle/hud-layout';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { HudSize, HudZone } from '@/types/battle/interface';

export function HudStage({
    editor,
    scene,
}: {
    editor: LayoutEditor;
    scene: { campaignId: string; rules: Ruleset };
}) {
    const { view, selected, edit, draft } = editor;

    const { screen, resolved } = view;

    const preview = usePreviewScene(
        scene.campaignId,
        scene.rules,
        view.viewer
    );

    const { ref, size } = useElementSize<HTMLDivElement>({ contentBox: true });

    const scale = size.width ? size.width / screen.w : 1;

    const cell = cellOf(screen);

    const [sizing, setSizing] = useState<HudSize | null>(null);

    const place = selected.id ? draft.blocks[selected.id] : null;

    const ghost =
        sizing && selected.id && place
            ? zoneRect(
                  resizeBlock(draft.blocks, selected.id, sizing)[selected.id] ??
                      place
              )
            : null;

    const drop = ({ x, y }: { x: number; y: number }) => {
        if (!ref.current) return;

        const box = ref.current.getBoundingClientRect();

        const zone = nearestZone(
            (Object.keys(view.zones) as HudZone[]).filter(
                (z) => view.zones[z] === 'free' || view.zones[z] === 'swap'
            ),
            { x: (x - box.left) / scale, y: (y - box.top) / scale },
            screen
        );

        if (zone) edit.move(zone);
    };

    return (
        <div
            ref={ref}
            data-testid="hud-stage"
            className="relative w-full overflow-hidden rounded-xl border border-hud-rule bg-hud-panel-2"
            style={{ aspectRatio: `${screen.w} / ${screen.h}` }}
        >
            <div
                className="absolute left-0 top-0 origin-top-left"
                style={{
                    width: screen.w,
                    height: screen.h,
                    transform: `scale(${scale})`,
                }}
            >
                <BattleSceneProvider value={preview}>
                    {/* as in battle, a timer block takes the timer off the hero */}
                    <HudSlotTargetsContext
                        value={{ timer: !!resolved?.placed.timer }}
                    >
                        <StageBlocks
                            placed={resolved?.placed ?? {}}
                            selected={selected.id}
                            onSelect={selected.select}
                            onDrop={drop}
                        />
                    </HudSlotTargetsContext>
                </BattleSceneProvider>
                {ghost && (
                    <div
                        className="pointer-events-none absolute rounded-xl border-4 border-dashed border-hud-accent"
                        style={{
                            left: HUD_PADDING_PX + ghost.x * cell.w,
                            top: HUD_PADDING_PX + ghost.y * cell.h,
                            width: ghost.w * cell.w,
                            height: ghost.h * cell.h,
                        }}
                    />
                )}
            </div>
            <StageResize
                editor={editor}
                scale={scale}
                cell={cell}
                onPreview={setSizing}
            />
            <ZoneMarkers editor={editor} scale={scale} />
        </div>
    );
}
