'use client';

import { useMemo, useReducer } from 'react';

import {
    availableSites,
    GEN_DEFAULT_DIMS,
    GEN_DEFAULTS,
    GEN_SITES,
    generateOpenMap,
    type GenIssue,
    type GenParams,
    type GenSite,
    normalizeGenParams,
    randomSeed,
    validateGenParams,
} from '@/lib/utils/battle/map-art/generate';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { MapArtScene } from '@/types/battle-map';

export interface GeneratorDraft {
    scene: MapArtScene | null;
    revision: number;
    issues: GenIssue[];
}

type Side = Partial<Pick<MapDims, 'cols' | 'rows'>>;

interface State {
    params: GenParams;
    dims: MapDims;
    revision: number;
}

type Action =
    | { type: 'patch'; patch: Partial<Omit<GenParams, 'seed'>> }
    | { type: 'seed'; seed: number }
    | { type: 'dims'; side: Side };

function reducer(state: State, action: Action): State {
    const revision = state.revision + 1;

    switch (action.type) {
        case 'patch':
            return {
                ...state,
                revision,
                params: normalizeGenParams({ ...state.params, ...action.patch }),
            };
        case 'seed':
            return {
                ...state,
                revision,
                params: { ...state.params, seed: action.seed >>> 0 },
            };
        case 'dims':
            return { ...state, revision, dims: { ...state.dims, ...action.side } };
    }
}

export function useMapGenerator({ fixedDims }: { fixedDims?: MapDims } = {}) {
    const [state, dispatch] = useReducer(reducer, undefined, () => ({
        params: { ...GEN_DEFAULTS, seed: randomSeed() },
        dims: GEN_DEFAULT_DIMS,
        revision: 0,
    }));

    const { params } = state;

    const dims = fixedDims ?? state.dims;

    const { cols, rows, gridType } = dims;

    const result = useMemo(() => {
        const mapDims: MapDims = { cols, rows, gridType };

        const issues = validateGenParams(params, mapDims);

        return {
            issues,
            scene: issues.length ? null : generateOpenMap(params, mapDims),
        };
    }, [params, cols, rows, gridType]);

    const open = availableSites(params);

    const sites = Object.fromEntries(
        GEN_SITES.map((s) => [s, open.includes(s)])
    ) as Record<GenSite, boolean>;

    return {
        params,
        size: { dims, editable: !fixedDims },
        sites,
        draft: { ...result, revision: state.revision } satisfies GeneratorDraft,
        actions: {
            patch: (patch: Partial<Omit<GenParams, 'seed'>>) =>
                dispatch({ type: 'patch', patch }),
            setSeed: (seed: number) => dispatch({ type: 'seed', seed }),
            setDims: (side: Side) => {
                if (!fixedDims) dispatch({ type: 'dims', side });
            },
            regenerate: () => dispatch({ type: 'seed', seed: randomSeed() }),
        },
    };
}

export type MapGenerator = ReturnType<typeof useMapGenerator>;
