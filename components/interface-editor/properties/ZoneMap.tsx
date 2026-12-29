'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { refusalText } from '../refusal-text';

import { HudButton } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import {
    HUD_COLS,
    HUD_ROWS,
    HUD_ZONES,
    type HudKey,
    type HudZone,
    type ZoneState,
} from '@/lib/utils/common/hud-layout';

const STATE_CLASS: Record<ZoneState, string> = {
    free: 'border-dashed border-hud-accent',
    swap: 'border-hud-accent',
    busy: 'border-hud-faint-deco bg-hud-faint-deco',
    foreign: 'border-hud-faint-deco',
};

/** The screen in small, with a button on every zone; the selected block moves from here */
export function ZoneMap<Id extends string>({
    editor,
    current,
    nameOf,
}: {
    editor: LayoutEditorOf<Id>;
    current: HudZone;
    nameOf(id: HudKey<Id>): string;
}) {
    const t = useTranslations('battleInterface');

    const { view, edit, draft, def, selected } = editor;

    const [pointed, setPointed] = useState<HudZone | null>(null);

    const labelOf = (zone: HudZone) => {
        const swap = view.swaps[zone];

        const name = t(`zones.${zone}`);

        if (view.zones[zone] === 'busy' && selected.id) {
            const why = def.hud.moveRefusal(draft.blocks, selected.id, zone);

            return why ? `${name}. ${refusalText(t, why, nameOf)}` : name;
        }

        if (!swap || zone === current) return name;

        return `${name}. ${t('editor.swap', { name: nameOf(swap) })}`;
    };

    return (
        <div className="space-y-1">
            <div
                role="group"
                aria-label={t('editor.zoneMap')}
                className="ds-inset p-2"
            >
                {/* taller than the screen it stands for, so that neighbouring zones do not overlap */}
                <div className="relative h-56">
                    {(Object.keys(HUD_ZONES) as HudZone[]).map((zone) => {
                        const { x, y, ax, ay } = HUD_ZONES[zone];

                        const here = zone === current;

                        const state = view.zones[zone];

                        return (
                            <HudButton
                                key={zone}
                                data-zone={zone}
                                data-state={here ? 'current' : state}
                                aria-label={labelOf(zone)}
                                aria-pressed={here}
                                title={labelOf(zone)}
                                disabled={
                                    !here &&
                                    (state === 'busy' || state === 'foreign')
                                }
                                className={cn(
                                    'absolute size-4 rounded-sm border pointer-coarse:min-h-0',
                                    here
                                        ? 'border-hud-accent bg-hud-accent'
                                        : STATE_CLASS[state]
                                )}
                                style={{
                                    left: `${(x / HUD_COLS) * 100}%`,
                                    top: `${(y / HUD_ROWS) * 100}%`,
                                    transform: `translate(${-ax * 100}%, ${-ay * 100}%)`,
                                }}
                                onClick={() => edit.move(zone, 'block')}
                                onPointerEnter={() => setPointed(zone)}
                                onPointerLeave={() => setPointed(null)}
                                onFocus={() => setPointed(zone)}
                                onBlur={() => setPointed(null)}
                            />
                        );
                    })}
                </div>
            </div>
            <p aria-live="polite" className="text-sm text-hud-muted">
                {labelOf(pointed ?? current)}
            </p>
        </div>
    );
}
