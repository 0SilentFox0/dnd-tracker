'use client';

import { useTranslations } from 'next-intl';

import { LOOK_NAME_KEYS, STATE_EDGE_IDS } from '../palette-tools';
import { buildPaletteGroups, shownGroups } from './palette-groups';

import { modeUiOf } from '@/components/battle/modes';
import type { BattleMapScene } from '@/lib/hooks/battle';
import { useHudParts } from '@/lib/hooks/battle-interface';
import { useCoarsePointer } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    type DmToolId,
    type DmToolsMode,
    visibleTools,
} from '@/lib/utils/battle/dm-tools';
import { activeModeWithConfig } from '@/lib/utils/battle/modes';

/** The palette's groups as this map, mode and layout give them */
export function usePaletteGroups(
    scene: BattleMapScene,
    {
        mode,
        inUse,
        phone,
    }: { mode: DmToolsMode; inUse: ReadonlySet<DmToolId>; phone: boolean }
) {
    const tDm = useTranslations('battleDm');

    const tSetup = useTranslations('battleSetup.map');

    const tUpdate = useTranslations('battle.map.update');

    const tMaps = useTranslator('maps');

    const touch = useCoarsePointer();

    const parts = useHudParts('palette');

    const edgesInMode = !!activeModeWithConfig(scene.map);

    const edgeHint = (id: DmToolId) =>
        edgesInMode
            ? tSetup('edgesDisabledMode')
            : scene.edgesLinked && !STATE_EDGE_IDS.includes(id)
              ? tSetup('edgesLinked')
              : undefined;

    const groups = buildPaletteGroups(scene, {
        shown: new Set(visibleTools('map', mode, inUse).map((x) => x.id)),
        phone,
        touch,
        ui: modeUiOf(scene.map),
        labels: {
            place: tDm('tools.place.name'),
            draw: tSetup('groups.draw'),
            edges: tSetup('panels.edges'),
            environment: tSetup('groups.environment'),
            look: tSetup('panels.look'),
            map: tSetup('groups.map'),
            mode: tSetup('panels.mode'),
        },
        hints: {
            edge: edgeHint,
            upToDate: tUpdate('upToDate'),
            look: {
                lookPaint: tMaps(LOOK_NAME_KEYS.lookPaint),
                lookLamps: tMaps(LOOK_NAME_KEYS.lookLamps),
            },
        },
    });

    return shownGroups(groups, parts);
}
