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
import { HUD_PARTS } from '@/lib/constants/battle/hud';
import { useHudParts } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';

const noop = () => {};

/** The strip of map tools with every group the content list has */
export function PalettePreview() {
    const t = useTranslations('battleDm');

    const tSetup = useTranslations('battleSetup.map');

    const row = useHudSlot()?.flow === 'row';

    const parts = useHudParts('palette');

    const labels: Record<PaletteGroupId, string> = {
        place: t('tools.place.name'),
        draw: tSetup('groups.draw'),
        edges: tSetup('panels.edges'),
        environment: tSetup('groups.environment'),
        look: tSetup('panels.look'),
        map: tSetup('groups.map'),
        mode: tSetup('panels.mode'),
    };

    const groups = HUD_PARTS.palette.ids.map((id) => ({
        id,
        node:
            id === 'place' ? (
                <PaletteItemButton
                    key={id}
                    item={{
                        id,
                        icon: GROUP_ICONS[id],
                        label: labels[id],
                        active: false,
                        onSelect: noop,
                    }}
                />
            ) : (
                <PaletteGroupButton
                    key={id}
                    group={{
                        id,
                        label: labels[id],
                        icon: GROUP_ICONS[id],
                        active: false,
                        items: [],
                    }}
                    expanded={false}
                    phone={false}
                    onClick={noop}
                />
            ),
    }));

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
