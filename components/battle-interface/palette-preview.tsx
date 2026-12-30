'use client';

import { useTranslations } from 'next-intl';
import { ChevronUp } from 'lucide-react';

import {
    GROUP_ICONS,
    type PaletteGroupId,
    shownGroups,
} from '@/components/battle/map/panels/palette/palette-groups';
import { PaletteGroupButton } from '@/components/battle/map/panels/palette/PaletteGroupButton';
import { PaletteItemButton } from '@/components/battle/map/panels/palette/PaletteItemButton';
import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import { useHudParts } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';

const noop = () => {};

/** The strip of map tools as a battle on a plain map opens it */
export function PalettePreview() {
    const t = useTranslations('battleDm');

    const tSetup = useTranslations('battleSetup.map');

    const row = useHudSlot()?.flow === 'row';

    const parts = useHudParts('palette');

    const group = (id: PaletteGroupId, label: string) => ({
        id,
        node: (
            <PaletteGroupButton
                key={id}
                group={{
                    id,
                    label,
                    icon: GROUP_ICONS[id],
                    active: false,
                    items: [],
                }}
                expanded={false}
                phone={false}
                onClick={noop}
            />
        ),
    });

    const groups = [
        {
            id: 'place' as const,
            node: (
                <PaletteItemButton
                    key="place"
                    item={{
                        id: 'place',
                        icon: GROUP_ICONS.place,
                        label: t('tools.place.name'),
                        active: false,
                        onSelect: noop,
                    }}
                />
            ),
        },
        group('draw', tSetup('groups.draw')),
        group('environment', tSetup('groups.environment')),
        group('map', tSetup('groups.map')),
    ];

    return (
        <div
            className={cn(
                HUD_FRAME_PANEL,
                'hud-tool-col relative flex max-h-full max-w-full flex-wrap content-start items-center *:shrink-0',
                row ? 'flex-row' : 'hud-tool-col-v flex-col'
            )}
        >
            {shownGroups(groups, parts).map((g) => g.node)}
            <HudButton
                aria-label={t('palette.hide')}
                className="hud-tool-handle pointer-coarse:min-h-0"
            >
                <ChevronUp className="size-4" aria-hidden />
            </HudButton>
        </div>
    );
}
