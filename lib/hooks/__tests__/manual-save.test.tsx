// @vitest-environment happy-dom
import { createElement, type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import { createFakeMapServer } from '@/lib/hooks/battle-maps/__tests__/fake-map-server';
import { useMapEditorSession } from '@/lib/hooks/battle-maps/editor/useMapEditorSession';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { useDeckEditor } from '@/lib/hooks/show/deck-editor/useDeckEditor';
import { useTerrainDraft } from '@/lib/hooks/terrain/editor/useTerrainDraft';
import { useTerrainSession } from '@/lib/hooks/terrain/save/useTerrainSession';
import { answerWindows, createStore, itSavesByHand, type Tab, windows } from '@/lib/test/manual-save-table';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import type { BattleMapFull } from '@/types/maps/battle-map';
import type { TerrainScene } from '@/types/maps/terrain';

const stores = vi.hoisted(() => ({}) as Record<'deck' | 'terrain', ReturnType<typeof createStore>>);

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useImageSize: () => null,
    useUnsavedChangesGuard: () => undefined,
}));

const deckNow = () => ({
    id: 'd1',
    title: stores.deck.mark,
    scenarioPageId: null,
    slides: [],
    updatedAt: String(stores.deck.version),
});

vi.mock('@/lib/api/decks', () => ({
    getDeck: async () => deckNow(),
    getDecks: async () => [],
    saveDeck: (_c: string, _d: string, body: { title: string; expectedUpdatedAt: string }) =>
        stores.deck.write(Number(body.expectedUpdatedAt), body.title, deckNow),
}));

const terrainNow = () => ({
    scene: { masks: [], materials: [stores.terrain.mark] } as unknown as TerrainScene,
    sceneVersion: stores.terrain.version,
});

vi.mock('@/lib/api/terrain', () => ({
    getTerrainScene: async () => terrainNow(),
    putTerrainScene: (_ref: unknown, body: { scene: { materials: string[] }; expectedSceneVersion: number }) =>
        stores.terrain.write(body.expectedSceneVersion, body.scene.materials[0], terrainNow),
}));

afterEach(cleanup);

const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
        QueryClientProvider,
        { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        createElement(ConfirmContext.Provider, { value: answerWindows }, children)
    );

itSavesByHand('battle map', () => {
    const server = createFakeMapServer();

    // the map is saved as a whole; the watched field is one the server counts as a change of it
    const marks: Record<string, number> = { stored: 0.5, first: 0.6, second: 0.7 };

    const markOf = (opacity: number) => Object.keys(marks).find((mark) => marks[mark] === opacity) ?? '';

    vi.stubGlobal('fetch', server.fetch);

    const open = async (): Promise<Tab> => {
        const onReload = vi.fn();

        const input = {
            campaignId: 'c1',
            source: server.full() as BattleMapFull,
            data: { tiles: server.tiles(), art: server.state.art },
            terrain: { scene: null, openPainter: () => undefined },
            onReload,
        };

        const { result, unmount } = renderHook(() => useMapEditorSession(input), { wrapper });

        return {
            edit: (mark) => result.current.draft.editor.actions.setOpacity(marks[mark]),
            dirty: () => result.current.draft.isDirty,
            press: () => void result.current.draft.save(),
            close: unmount,
            tookTheirs: () => onReload.mock.calls.length === 1,
        };
    };

    return {
        open,
        stored: () => markOf(server.state.header.opacity as number),
        changes: () => server.state.version - 5,
        next: (answer) => server.answerNext(answer),
        hold: server.hold,
    };
});

itSavesByHand('slide deck', () => {
    stores.deck = createStore('stored');

    return {
        open: async () => {
            const { result, unmount } = renderHook(() => useDeckEditor('c1', deckNow()), { wrapper });

            return {
                edit: (title) => result.current.dispatch({ type: 'rename', title }),
                dirty: () => result.current.dirty,
                press: () => void result.current.save(),
                close: unmount,
                tookTheirs: () => !result.current.dirty && result.current.draft.title === stores.deck.mark,
            };
        },
        stored: () => stores.deck.mark,
        changes: () => stores.deck.version - 1,
        next: (answer) => stores.deck.answers.push(answer),
        hold: stores.deck.hold,
    };
});

itSavesByHand(
    'terrain',
    () => {
        stores.terrain = createStore('stored');

        const ref = { kind: 'world', campaignId: 'c1', mapId: 'm1' } as const;

        return {
            open: async () => {
                const { scene, sceneVersion } = terrainNow();

                const masks = createMaskSet(2, 2, 0);

                const { result, unmount } = renderHook(
                    () => {
                        const draft = useTerrainDraft(scene, masks);

                        const session = useTerrainSession({
                            owner: ref,
                            editor: { ...draft, api: { scene: draft.current() } } as never,
                            renderer: null,
                            mount: { sceneVersion },
                            on: { start: () => {}, baked: () => {}, close: () => {} },
                        });

                        const [overwritten, setOverwritten] = useState(false);

                        // the banner of a conflict offers "save my version"; "theirs" is a reload of the page
                        useEffect(() => {
                            if (!session.conflict || overwritten || windows.answer !== 'mine') return;

                            setOverwritten(true);
                            session.overwrite();
                        }, [session, overwritten]);

                        return { draft, session };
                    },
                    { wrapper }
                );

                return {
                    edit: (mark) => {
                        const { draft } = result.current;

                        draft.commitScene({ ...draft.current(), materials: [mark] } as never);
                        draft.markChanged();
                    },
                    dirty: () => result.current.session.unsaved,
                    press: () => result.current.session.save(),
                    close: unmount,
                    tookTheirs: () => true,
                };
            },
            stored: () => stores.terrain.mark,
            changes: () => stores.terrain.version - 1,
            next: (answer) => stores.terrain.answers.push(answer),
            hold: stores.terrain.hold,
        };
    },
    { asks: false }
);

