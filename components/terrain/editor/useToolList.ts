import { useTranslations } from 'next-intl';

import type { TerrainEditorMount } from './mount';
import { CORE_TOOL_GROUPS, CORE_TOOL_ICONS, type ToolbarTool } from './TerrainToolbar';

import { CORE_TOOLS } from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const HOTKEYS = { material: 'B', stamp: 'S', eraser: 'E' };

/** Core tools first, then the tools of the mode. */
export function useToolList(mount?: TerrainEditorMount): ToolbarTool[] {
    const t = useTranslations('terrain.tools');

    const tDynamic = useTranslator('terrain');

    const hotkeys = { ...HOTKEYS, ...mount?.coreHotkeys };

    return [
        ...(mount?.coreTools ?? CORE_TOOLS).map((id) => ({
            id,
            icon: CORE_TOOL_ICONS[id],
            hotkey: hotkeys[id],
            name: t(`${id}.name`),
            hint: t(`${id}.hint`),
            group: CORE_TOOL_GROUPS[id],
        })),
        ...(mount?.extraTools ?? []).map((def) => ({
            id: def.id,
            icon: def.icon,
            hotkey: def.hotkey,
            name: tDynamic(def.labelKey),
            hint: def.hintKey ? tDynamic(def.hintKey) : undefined,
            group: def.group,
        })),
    ];
}
