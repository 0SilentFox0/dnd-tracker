'use client';

import { useTranslations } from 'next-intl';

import type { PaletteGroupId } from './palette-groups';

export function usePaletteLabels(): Record<PaletteGroupId, string> {
    const tDm = useTranslations('battleDm');

    const tSetup = useTranslations('battleSetup.map');

    return {
        place: tDm('tools.place.name'),
        draw: tSetup('groups.draw'),
        edges: tSetup('panels.edges'),
        environment: tSetup('groups.environment'),
        look: tSetup('panels.look'),
        map: tSetup('groups.map'),
        mode: tSetup('panels.mode'),
    };
}
