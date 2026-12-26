'use client';

import { useCallback } from 'react';

import { protoType } from '@/lib/constants/terrain/settlement';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { Translator } from '@/lib/i18n/translate/translator';
import { generateLocationLazy } from '@/lib/utils/terrain/generate/settlement/lazy';
import { DEFAULT_LOCATION_PARAMS, type LocationGenParams, NAME_PARTS, type SettlementNames } from '@/lib/utils/terrain/generate/settlement/params';
import type { SettlementKind, TerrainGenerator } from '@/types/maps/terrain';

const list = (length: number, text: (i: number) => string) => Array.from({ length }, (_, i) => text(i));

/** A worker cannot translate, so it gets every name it may choose from. */
const namesOf = (t: Translator, kind: SettlementKind): SettlementNames => ({
    prefix: list(NAME_PARTS.prefix, (i) => t(`location.names.prefix.${i}`)),
    suffix: list(NAME_PARTS.suffix, (i) => t(`location.names.suffix.${protoType(kind)}.${i}`)),
    subtitle: t(`location.subtitle.${kind}`),
});

export function useLocationGenerator(): TerrainGenerator {
    const t = useTranslator('terrain');

    return useCallback<TerrainGenerator>(
        (req, signal) => {
            const params: LocationGenParams = { ...DEFAULT_LOCATION_PARAMS, ...(req.extra as Partial<LocationGenParams> | undefined) };

            return generateLocationLazy(req, params, namesOf(t, params.kind), signal);
        },
        [t]
    );
}
