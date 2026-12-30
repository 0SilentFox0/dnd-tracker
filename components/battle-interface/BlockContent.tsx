'use client';

import { useTranslations } from 'next-intl';
import { Search, Settings } from 'lucide-react';

import { type Part, PartList } from './PartList';

import { DM_TAB_ICONS } from '@/components/battle/dm/tools/DmToolsView';
import { GROUP_ICONS } from '@/components/battle/map/panels/palette/palette-groups';
import { actionIcon } from '@/components/hud/icons/battle';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import {
    HUD_PARTS,
    type HudPartId,
    type HudPartsBlock,
} from '@/lib/constants/battle/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import {
    arrangeParts,
    type HudPartsSpec,
} from '@/lib/utils/common/hud-layout/parts';
import type { HudBlockId } from '@/types/battle/interface';

type Named<B extends HudPartsBlock> = Record<
    HudPartId<B>,
    { name: string; icon: PaletteIcon }
>;

function useNamedParts(): { [B in HudPartsBlock]: Named<B> } {
    const dm = useTranslations('battleDm');

    const drawers = useTranslations('battle.drawers');

    const search = useTranslations('common.helpSearch');

    const map = useTranslations('battleSetup.map');

    const tab = (id: HudPartId<'dm'>) => ({
        name: dm(`blocks.${id}`),
        icon: DM_TAB_ICONS[id],
    });

    const group = (id: HudPartId<'palette'>, name: string) => ({
        name,
        icon: GROUP_ICONS[id],
    });

    return {
        dm: {
            battle: tab('battle'),
            party: tab('party'),
            atmosphere: tab('atmosphere'),
            music: tab('music'),
            soundboard: tab('soundboard'),
        },
        menu: {
            reopen: { name: dm('drawer.reopen'), icon: actionIcon.railDm },
            search: { name: search('title'), icon: Search },
            settings: { name: drawers('settings'), icon: Settings },
            log: { name: drawers('log'), icon: actionIcon.railLog },
        },
        palette: {
            place: group('place', dm('tools.place.name')),
            draw: group('draw', map('groups.draw')),
            edges: group('edges', map('panels.edges')),
            environment: group('environment', map('groups.environment')),
            look: group('look', map('panels.look')),
            map: group('map', map('groups.map')),
            mode: group('mode', map('panels.mode')),
        },
    };
}

/** The «Content» tab of a block made of parts */
export function BlockContent({
    editor,
    block,
}: {
    editor: LayoutEditorOf<HudBlockId>;
    block: HudPartsBlock;
}) {
    const t = useTranslations('interfaceEditor.editor');

    const names = useNamedParts()[block] as Record<
        string,
        { name: string; icon: PaletteIcon }
    >;

    const spec: HudPartsSpec = HUD_PARTS[block];

    const stored = editor.draft.parts[block];

    const { all, shown } = arrangeParts(spec, stored);

    // the reopen button of the DM panel is not on a player's screen
    const listed = all.filter(
        (id) => id !== 'reopen' || editor.view.viewer === 'dm'
    );

    const visible = listed.filter((id) => shown.includes(id));

    const save = (order: string[], hidden: string[]) =>
        editor.edit.parts(block, { order, hidden });

    const toggle = (id: string) =>
        save(
            all,
            shown.includes(id)
                ? [...(stored?.hidden ?? []), id]
                : (stored?.hidden ?? []).filter((other) => other !== id)
        );

    const reasonOf = (id: string) =>
        spec.fixed?.includes(id)
            ? t('partFixed')
            : visible.length === 1 && visible[0] === id
              ? t('partLast')
              : undefined;

    const parts: Part[] = listed.map((id) => ({
        id,
        ...names[id],
        eye: {
            shown: shown.includes(id),
            reason: reasonOf(id),
            toggle: () => toggle(id),
        },
    }));

    return (
        <PartList
            title={t('contentTab')}
            parts={parts}
            onOrder={(ids) => {
                // parts the viewer does not have keep their places
                let next = 0;

                save(
                    all.map((id) => (listed.includes(id) ? ids[next++] : id)),
                    stored?.hidden ?? []
                );
            }}
            reset={{
                done: !stored,
                run: () => editor.edit.parts(block, undefined),
            }}
        />
    );
}
