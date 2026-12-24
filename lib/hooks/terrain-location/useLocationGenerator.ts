'use client';

import { useCallback, useRef } from 'react';

import { protoType } from '@/lib/constants/terrain/settlement';
import type { Translator } from '@/lib/i18n/translator';
import { useTranslator } from '@/lib/i18n/use-translator';
import { generateLocationLazy } from '@/lib/utils/terrain/generate/settlement/lazy';
import { DEFAULT_LOCATION_PARAMS, type LocationGenParams, NAME_PARTS, type SettlementNames } from '@/lib/utils/terrain/generate/settlement/params';
import type { SettlementKind, TerrainGenerator } from '@/types/terrain';

const list = (length: number, text: (i: number) => string) => Array.from({ length }, (_, i) => text(i));

/** A worker cannot translate, so it gets every name it may choose from. */
const namesOf = (t: Translator, kind: SettlementKind): SettlementNames => ({
    prefix: list(NAME_PARTS.prefix, (i) => t(`location.names.prefix.${i}`)),
    suffix: list(NAME_PARTS.suffix, (i) => t(`location.names.suffix.${protoType(kind)}.${i}`)),
    subtitle: t(`location.subtitle.${kind}`),
});

export function useLocationGenerator(): TerrainGenerator {
    const t = useTranslator('terrain');

    const tRef = useRef(t);

    tRef.current = t;

    return useCallback<TerrainGenerator>((req, signal) => {
        const params: LocationGenParams = { ...DEFAULT_LOCATION_PARAMS, ...(req.extra as Partial<LocationGenParams> | undefined) };

        return generateLocationLazy(req, params, namesOf(tRef.current, params.kind), signal);
    }, []);
}
