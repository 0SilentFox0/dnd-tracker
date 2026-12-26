import { cleanup, renderHook } from '@testing-library/react';

import {
    jsonRequest,
    type Row,
    run,
    served,
    type StoredForm,
} from './harness';

import { useLayerForm } from '@/lib/hooks/world/layers/useLayerForm';
import { useMapFields } from '@/lib/hooks/world/maps/useMapFields';
import { useMarkerFields } from '@/lib/hooks/world/markers/useMarkerFields';
import { useSessionForm } from '@/lib/hooks/world/travel/useSessionForm';
import { useNotesPanel } from '@/lib/hooks/world/useNotesPanel';
import { updateWorldMapHandler } from '@/lib/server/world/map/handlers';
import { layerPatchHandler } from '@/lib/server/world/map/layer-handlers';
import { toWorldLayer } from '@/lib/server/world/map/layer-store';
import { updateWorldMarkerHandler } from '@/lib/server/world/map/marker-handlers';
import { updateNoteHandler } from '@/lib/server/world/map/note-handlers';
import { toNote } from '@/lib/server/world/map/note-store';
import { toWorldMap, toWorldMarker } from '@/lib/server/world/map/store';
import { sessionPatchHandler } from '@/lib/server/world/session-handlers';
import { toWorldSession } from '@/lib/server/world/session-store';

/** Bodies the mocked world mutations of the open form were given */
export const sent: unknown[] = [];

const mutation = {
    isPending: false,
    mutateOk: async (input: { data: unknown }) => {
        sent.push(input.data);

        return true;
    },
};

const editor = {
    marker: { update: mutation, remove: mutation },
    map: { update: mutation, remove: mutation },
    layers: { update: mutation, setHeroes: mutation },
} as never;

export const worldMutations = { update: mutation, create: mutation };

/** Mounts, lets the case act, unmounts (debounced commits flush then) */
async function session<T>(hook: () => T, act: (form: () => T) => unknown) {
    sent.length = 0;

    const { result } = renderHook(hook);

    await act(() => result.current);
    cleanup();

    return [...sent];
}

const at = new Date('2026-01-02T10:00:00.000Z');

const marker: Row = {
    id: 'm1',
    mapId: 'map1',
    kind: 'point',
    x: 0.4,
    y: 0.6,
    polygon: null,
    name: 'Tavern',
    icon: 'castle',
    color: '#aa2200',
    dmNote: 'The keeper lies',
    description: 'A warm place',
    alwaysVisible: true,
    sortOrder: 3,
    layerId: 'l1',
    labelMode: 'hidden',
    fillOpacity: 0.4,
    map: { campaignId: 'c1' },
    childMap: null,
};

const markerForm: StoredForm = {
    name: 'world marker',
    endpoints: ['campaigns/[id]/world/markers/[markerId] PATCH'],
    rows: {
        rich: marker,
        bare: {
            ...marker,
            icon: null,
            color: null,
            dmNote: null,
            description: null,
            layerId: null,
            labelMode: null,
            fillOpacity: null,
        },
        old: {
            ...marker,
            icon: 'gone-icon',
            color: 'red',
            labelMode: 'sometimes',
            dmNote: '  padded note\n',
            description: '\n\nindented',
        },
    },
    save: (row, edit) =>
        session(
            () =>
                useMarkerFields({
                    marker: toWorldMarker(row as never),
                    editor,
                    select: () => {},
                }),
            async (form) => {
                if (edit) await run(() => form().setNote('New note'));

                form().commitName();
                form().commitNote();
                form().commitDescription();
            }
        ),
    store: (row, body) =>
        served(row, () =>
            updateWorldMarkerHandler(jsonRequest(body), 'c1', 'm1')
        ),
    edit: () => ({ dmNote: 'New note' }),
};

const map: Row = {
    id: 'map1',
    campaignId: 'c1',
    name: 'Ashan',
    parentMarkerId: null,
    imageUrl: 'https://cdn.test/map.webp',
    width: 2000,
    height: 1000,
    fogEnabled: true,
    revealRadius: 0.12,
    entryX: 0.1,
    entryY: 0.9,
    updatedAt: at,
};

const mapForm: StoredForm = {
    name: 'world map',
    endpoints: ['campaigns/[id]/world/maps/[mapId] PATCH'],
    rows: {
        rich: map,
        old: { ...map, revealRadius: 3, entryX: null, entryY: null },
    },
    save: (row, edit) =>
        session(
            () =>
                useMapFields({
                    campaignId: 'c1',
                    detail: { map: toWorldMap(row as never) } as never,
                    maps: [],
                    editor,
                    openMap: () => {},
                }),
            async (form) => {
                if (edit) await run(() => form().setName('Renamed'));

                form().commitName();
                form().commitRadius();
            }
        ),
    store: (row, body) =>
        served(row, () =>
            updateWorldMapHandler(jsonRequest(body), 'c1', 'map1')
        ),
    edit: () => ({ name: 'Renamed' }),
};

const layer: Row = {
    id: 'l1',
    mapId: 'map1',
    name: 'Roads',
    color: '#112233',
    visibility: 'heroes',
    heroes: [{ characterId: 'h1' }],
    sortOrder: 2,
    imageUrl: 'https://cdn.test/layer.webp',
    imgX: 0.1,
    imgY: 0.2,
    imgW: 0.5,
    imgH: 0.4,
    opacity: 0.8,
    icon: 'castle',
    zoneOpacity: 0.3,
    zoneLabels: 'hidden',
    map: { campaignId: 'c1' },
};

const layerForm: StoredForm = {
    name: 'world layer',
    endpoints: ['campaigns/[id]/world/layers/[layerId] PATCH'],
    rows: {
        rich: layer,
        old: {
            ...layer,
            color: null,
            visibility: 'party',
            imageUrl: null,
            icon: null,
            zoneOpacity: null,
            zoneLabels: null,
            heroes: [],
        },
    },
    save: (row, edit) =>
        session(
            () =>
                useLayerForm({
                    campaignId: 'c1',
                    layer: toWorldLayer(row as never),
                    layers: (editor as { layers: never }).layers,
                    mapAspect: 2,
                }),
            async (form) => {
                if (edit) await run(() => form().changeOpacity(0.5));

                form().commitName();
            }
        ),
    store: (row, body) =>
        served(row, () => layerPatchHandler(jsonRequest(body), 'c1', 'l1')),
    edit: () => ({ opacity: 0.5 }),
};

const gameSession: Row = {
    id: 's1',
    campaignId: 'c1',
    name: 'Session 3',
    description: 'The bridge',
    color: '#336699',
    startedAt: at,
    endedAt: at,
    endReason: 'dm',
};

const sessionForm: StoredForm = {
    name: 'game session',
    endpoints: ['campaigns/[id]/world/sessions/[sessionId] PATCH'],
    rows: {
        rich: gameSession,
        old: { ...gameSession, description: null, endReason: null },
    },
    save: (row, edit) =>
        session(
            () =>
                useSessionForm({
                    campaignId: 'c1',
                    session: toWorldSession(row as never),
                    onDone: () => {},
                }),
            async (form) => {
                if (edit)
                    await run(() => form().fields.setName('Session three'));

                await form().submit();
            }
        ),
    // every reader takes an empty description for none
    view: (row) => ({ ...row, description: row.description || null }),
    store: (row, body) =>
        served(row, () =>
            sessionPatchHandler(jsonRequest(body), 'c1', 's1')
        ),
    edit: () => ({ name: 'Session three' }),
};

const note: Row = {
    id: 'n1',
    markerId: 'm1',
    authorUserId: 'dm',
    author: { displayName: 'DM' },
    characterId: null,
    visibility: 'public',
    text: 'Seen at dusk',
    createdAt: at,
    updatedAt: at,
    marker: { mapId: 'map1', map: { campaignId: 'c1' } },
};

const noteForm: StoredForm = {
    name: 'world note',
    endpoints: ['campaigns/[id]/world/notes/[noteId] PATCH'],
    rows: {
        rich: note,
        old: { ...note, visibility: 'everyone', characterId: 'gone' },
    },
    save: (row, edit) =>
        session(
            () =>
                useNotesPanel({
                    campaignId: 'c1',
                    mapId: 'map1',
                    markerId: 'm1',
                    notes: [],
                    heroes: [],
                    isDM: true,
                }),
            async (form) => {
                await run(() =>
                    form().startEdit(toNote(row as never, 'dm'))
                );

                if (edit) await run(() => form().setEditText('Gone by dawn'));

                await form().saveEdit();
            }
        ),
    store: (row, body) =>
        served(row, () => updateNoteHandler(jsonRequest(body), 'c1', 'n1')),
    edit: () => ({ text: 'Gone by dawn' }),
};

export const WORLD_FORMS = [
    markerForm,
    mapForm,
    layerForm,
    sessionForm,
    noteForm,
];
