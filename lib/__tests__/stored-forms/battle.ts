import { act, cleanup, renderHook } from '@testing-library/react';
import { expect } from 'vitest';

import { type Row, type StoredForm, writeRow } from './harness';

import { useMapEditorDraft } from '@/lib/hooks/battle-maps/editor/useMapEditorDraft';
import { usePlanDraft } from '@/lib/hooks/battles/plan/usePlanDraft';
import { useBattleMapEditor } from '@/lib/hooks/battles/setup/map/useBattleMapEditor';
import { useBattleForm } from '@/lib/hooks/battles/setup/useBattleForm';
import { useBattleParticipants } from '@/lib/hooks/battles/setup/useBattleParticipants';
import { useBattleSetupInitial } from '@/lib/hooks/battles/setup/useBattleSetup';
import { battlePlanSchema, planUpdateBodySchema } from '@/lib/schemas/battle/plan';
import { battleMapSaveSchema } from '@/lib/schemas/maps/battle-maps';
import { patchBattleSchema } from '@/lib/server/battles/record/schemas';
import { headerWithZones } from '@/lib/utils/battle/map-storage/header-zones';
import { toInputJson } from '@/lib/utils/common/records/json';

/** What the mocked battle and map mutations of the open form were given */
export const battleSent: unknown[] = [];

export const loadedBattle = { data: undefined as unknown };

const inlineMap = {
    gridType: 'square',
    cols: 20,
    rows: 15,
    background: null,
    opacity: 0.6,
    startZones: {
        ally: [{ x: 0, y: 0, w: 3, h: 3 }],
        enemy: [{ x: 10, y: 10, w: 3, h: 3 }],
    },
    blocked: ['1:1'],
    sightBlocked: ['2:2'],
    plainGrid: true,
    gridOffset: { x: 0.25, y: 0.5 },
    walls: ['3:3:e'],
    bars: ['5:5:s'],
    doors: { '6:6:e': { open: false, locked: true } },
    weather: 'rain',
    ambientLight: 'dim',
    motion: { axis: 'x', speed: 1 },
    moveColor: '#00ff00',
};

const participants = [
    { id: 'h1', type: 'character', side: 'ally' },
    { id: 'u1', type: 'unit', side: 'enemy', quantity: 3, reserved: 1 },
];

const battle: Row = {
    id: 'b1',
    name: 'Ambush',
    description: 'On the road',
    participants,
    turnTimerSeconds: 90,
    status: 'prepared',
    map: inlineMap,
    mapRef: null,
};

async function saveSetup(row: Row, edit?: boolean) {
    battleSent.length = 0;
    loadedBattle.data = row;

    const loaded = renderHook(() => useBattleSetupInitial('c1', 'b1'));

    const initial = loaded.result.current.initial!;

    const { result } = renderHook(() => {
        const roster = useBattleParticipants(initial.participants);

        const mapEditor = useBattleMapEditor(initial.map);

        return useBattleForm({
            campaignId: 'c1',
            battleId: 'b1',
            formData: {
                name: edit ? 'Night ambush' : initial.name,
                description: initial.description,
                turnTimerSeconds: initial.turnTimerSeconds ?? null,
            },
            participants: roster.list,
            map: mapEditor.state.value,
            startZones: mapEditor.state.map.startZones,
            library: {
                mapId: initial.mapRef?.mapId ?? null,
                isLinked: !!initial.mapRef,
            },
        });
    });

    act(() => result.current.actions.submit({ preventDefault() {} } as never));
    cleanup();

    return [...battleSent];
}

/** The columns `patchBattleRecord` writes for a body without a relink */
function storeSetup(row: Row, body: unknown): Row {
    const { map, startZones, ...rest } = patchBattleSchema.parse(body);

    const source = map === undefined && startZones !== undefined ? row.map : map;

    return writeRow(row, {
        ...rest,
        map: source
            ? headerWithZones(toInputJson(source), startZones)
            : source,
    });
}

const setupForm: StoredForm = {
    name: 'battle setup',
    endpoints: ['campaigns/[id]/battles/[battleId] PATCH'],
    rows: {
        rich: battle,
        bare: {
            ...battle,
            description: null,
            turnTimerSeconds: null,
            map: null,
        },
        old: { ...battle, map: { cols: 10, rows: 10, background: null, opacity: 1 } },
        linked: {
            ...battle,
            map: inlineMap,
            mapRef: { mapId: 'lib1', version: 2 },
        },
    },
    // every reader takes an empty description for none
    view: (row) => ({ ...row, description: row.description || null }),
    save: saveSetup,
    store: storeSetup,
    edit: () => ({ name: 'Night ambush' }),
};

const trigger = {
    id: 't1',
    label: 'Reinforcements',
    mode: 'auto',
    repeat: true,
    enabled: false,
    when: { type: 'hpCrossBelow', who: 'any', percent: 30 },
    conditions: [],
    actions: [{ type: 'message', text: 'Horns', audience: 'all' }],
};

const plan: Row = {
    triggers: [
        trigger,
        {
            ...trigger,
            id: 't2',
            when: { type: 'roundStart', round: 3 },
            actions: [{ type: 'audio', trackId: null }],
        },
    ],
};

const planForm: StoredForm = {
    name: 'battle plan',
    endpoints: ['campaigns/[id]/battles/[battleId]/plan PUT'],
    rows: {
        rich: plan,
        empty: { triggers: [] },
    },
    save: async (row, edit) => {
        const stored = battlePlanSchema.parse(row).triggers;

        const { result } = renderHook(() => usePlanDraft(stored));

        if (edit) {
            act(() => result.current.set.add('dead'));

            const added = result.current.triggers.at(-1)!;

            act(() =>
                result.current.set.update(added.id, {
                    actions: [
                        { type: 'message', text: 'Fallen', audience: 'dm' },
                    ],
                })
            );
        }

        const body = { triggers: result.current.triggers };

        cleanup();

        return [body];
    },
    store: (row, body) => writeRow(row, planUpdateBodySchema.parse(body)),
    edit: (row) => ({
        triggers: [
            ...(row.triggers as unknown[]),
            {
                id: expect.any(String),
                label: '',
                mode: 'ask',
                repeat: false,
                enabled: true,
                when: { type: 'dead', who: 'any' },
                conditions: [],
                actions: [{ type: 'message', text: 'Fallen', audience: 'dm' }],
            },
        ],
    }),
};

const libraryMap: Row = {
    id: 'lib1',
    campaignId: 'c1',
    name: 'Crypt',
    version: 3,
    map: { ...inlineMap, walls: undefined, bars: undefined, startZones: undefined },
    walls: ['3:3:e'],
    bars: ['5:5:s'],
};

async function saveLibraryMap(row: Row, edit?: boolean) {
    battleSent.length = 0;

    const writes = {
        write: async (w: {
            send(v: object): unknown;
            accept(brief: object): unknown;
        }) => {
            await w.send({ version: 3, name: row.name, saveId: undefined });
        },
    };

    const { result } = renderHook(() =>
        useMapEditorDraft('c1', row as never, writes as never)
    );

    if (edit) await act(async () => result.current.name.set('Deep crypt'));

    await act(async () => void (await result.current.save()));
    cleanup();

    return [...battleSent];
}

const libraryForm: StoredForm = {
    name: 'library battle map',
    endpoints: ['campaigns/[id]/maps/[mapId] PUT'],
    rows: {
        rich: libraryMap,
        old: {
            ...libraryMap,
            map: { cols: 8, rows: 8, background: null, opacity: 1 },
            walls: [],
            bars: [],
        },
    },
    save: saveLibraryMap,
    store: (row, body) => {
        const { name, map, walls, bars } = battleMapSaveSchema.parse(body);

        return writeRow(row, { name, map, walls, bars });
    },
    edit: () => ({ name: 'Deep crypt' }),
};

export const BATTLE_FORMS = [setupForm, planForm, libraryForm];
