'use client';

import { useTranslations } from 'next-intl';

import { anchorOf } from './stage-math';

import { HudIconButton } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import { HUD_ZONES, type HudZone } from '@/lib/utils/common/hud-layout';

/** Where the selected block can go; drawn over the scaled stage in screen pixels */
export function ZoneMarkers<Id extends string>({
    editor,
    scale,
    nameOf,
}: {
    editor: LayoutEditorOf<Id>;
    scale: number;
    nameOf(id: Id): string;
}) {
    const t = useTranslations('battleInterface');

    const { view, selected, draft, edit } = editor;

    const current = selected.id ? draft.blocks[selected.id]?.z : undefined;

    return (Object.keys(view.zones) as HudZone[])
        .filter((z) => view.zones[z] !== 'foreign' && z !== current)
        .map((zone) => {
            const { ax, ay } = HUD_ZONES[zone];

            const at = anchorOf(zone, view.box);

            const swap = view.swaps[zone];

            const busy = view.zones[zone] === 'busy';

            const note = busy
                ? t('editor.busy')
                : swap && t('editor.swap', { name: nameOf(swap) });

            const name = t(`zones.${zone}`);

            return (
                <HudIconButton
                    key={zone}
                    title={note ? `${name}. ${note}` : name}
                    disabled={busy}
                    className={cn(
                        'absolute z-10 rounded-lg border-2 border-dashed border-hud-accent bg-hud-panel',
                        swap && 'border-solid',
                        busy && 'border-hud-faint-deco'
                    )}
                    style={{
                        left: at.x * scale,
                        top: at.y * scale,
                        transform: `translate(${-ax * 100}%, ${-ay * 100}%)`,
                    }}
                    onClick={() => edit.move(zone)}
                />
            );
        });
}
