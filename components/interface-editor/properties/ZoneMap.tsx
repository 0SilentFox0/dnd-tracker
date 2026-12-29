'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftRight, type LucideIcon } from 'lucide-react';

import { refusalText } from '../refusal-text';

import { HudButton } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import {
    baseOf,
    type HudKey,
    type HudZone,
    type ResolvedHudOf,
    type ZoneState,
} from '@/lib/utils/common/hud-layout';

/** Column and row in the small screen: a 7×5 grid, so that targets never overlap */
const AT: Record<HudZone, [number, number]> = {
    tl: [1, 1],
    tl2: [2, 1],
    tc: [4, 1],
    tr2: [6, 1],
    tr: [7, 1],
    l1: [1, 2],
    t2: [4, 2],
    r1: [7, 2],
    l2: [1, 3],
    li: [2, 3],
    ri: [6, 3],
    r2: [7, 3],
    l3: [1, 4],
    b2: [4, 4],
    r3: [7, 4],
    bl: [1, 5],
    bl2: [2, 5],
    bc: [4, 5],
    br2: [6, 5],
    br: [7, 5],
};

const STATE_CLASS: Record<ZoneState, string> = {
    free: 'border-dashed border-hud-accent',
    swap: 'border-dashed border-hud-accent text-hud-accent-fg',
    busy: 'border-dashed border-hud-faint-deco opacity-60',
    foreign: 'hidden',
};

/** The screen in small: the blocks as outlines, and a button on every zone the block may stand in */
export function ZoneMap<Id extends string>({
    editor,
    id,
    nameOf,
}: {
    editor: LayoutEditorOf<Id>;
    /** the selected block, switched on */
    id: HudKey<Id>;
    nameOf(id: HudKey<Id>): string;
}) {
    const t = useTranslations('battleInterface');

    const { view, edit, draft, def } = editor;

    const [pointed, setPointed] = useState<HudZone | null>(null);

    const current = draft.blocks[id]?.z;

    if (!current) return null;

    const labelOf = (zone: HudZone) => {
        const name = t(`zones.${zone}`);

        if (zone === current) return t('editor.zoneCurrent', { name });

        if (view.zones[zone] === 'busy') {
            const why = def.hud.moveRefusal(draft.blocks, id, zone);

            return why ? `${name}. ${refusalText(t, why, nameOf)}` : name;
        }

        const swap = view.swaps[zone];

        return swap
            ? `${name}. ${t('editor.swap', { name: nameOf(swap) })}`
            : name;
    };

    const placed: ResolvedHudOf<HudKey<Id>>['placed'] =
        view.resolved?.placed ?? {};

    return (
        <div className="space-y-1">
            <div
                role="group"
                aria-label={t('editor.zoneMap')}
                className="ds-inset p-1"
            >
                <div className="relative">
                    <div aria-hidden className="absolute inset-0">
                        {(Object.keys(placed) as HudKey<Id>[]).map((key) => {
                            const px = placed[key]?.px;

                            const Icon: LucideIcon = def.icons[baseOf<Id>(key)];

                            return (
                                px && (
                                    <span
                                        key={key}
                                        data-outline={key}
                                        className={cn(
                                            'absolute flex items-center justify-center overflow-hidden rounded-sm border',
                                            key === id
                                                ? 'border-hud-accent bg-hud-accent text-hud-accent-ink'
                                                : 'border-hud-faint-deco bg-hud-panel text-hud-faint'
                                        )}
                                        style={{
                                            left: `${(px.x / view.box.w) * 100}%`,
                                            top: `${(px.y / view.box.h) * 100}%`,
                                            width: `${(px.w / view.box.w) * 100}%`,
                                            height: `${(px.h / view.box.h) * 100}%`,
                                        }}
                                    >
                                        <Icon className="size-3" />
                                    </span>
                                )
                            );
                        })}
                    </div>
                    <div className="relative grid grid-cols-7 grid-rows-5 gap-px">
                        {def.hud.registry.blocks[baseOf<Id>(id)].zones.map(
                            (zone) => {
                                const here = zone === current;

                                const state = view.zones[zone];

                                const [column, row] = AT[zone];

                                return (
                                    <HudButton
                                        key={zone}
                                        data-zone={zone}
                                        data-state={here ? 'current' : state}
                                        aria-label={labelOf(zone)}
                                        aria-pressed={here}
                                        aria-disabled={
                                            (!here && state === 'busy') ||
                                            undefined
                                        }
                                        title={labelOf(zone)}
                                        className={cn(
                                            'flex h-7 min-w-6 items-center justify-center rounded-sm border pointer-coarse:min-h-0',
                                            // the block's own outline marks the place; a folded block has none
                                            !here
                                                ? STATE_CLASS[state]
                                                : placed[id]
                                                  ? 'border-transparent'
                                                  : 'border-hud-accent bg-hud-accent'
                                        )}
                                        style={{
                                            gridColumnStart: column,
                                            gridRowStart: row,
                                        }}
                                        onClick={() => edit.move(zone, 'block')}
                                        onPointerEnter={() => setPointed(zone)}
                                        onPointerLeave={() => setPointed(null)}
                                        onFocus={() => setPointed(zone)}
                                        onBlur={() => setPointed(null)}
                                    >
                                        {!here && state === 'swap' && (
                                            <ArrowLeftRight
                                                className="size-4"
                                                aria-hidden
                                            />
                                        )}
                                    </HudButton>
                                );
                            }
                        )}
                    </div>
                </div>
            </div>
            <p aria-live="polite" className="text-sm text-hud-muted">
                {labelOf(pointed ?? current)}
            </p>
        </div>
    );
}
