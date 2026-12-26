// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import * as scenarioApi from '@/lib/api/scenario';
import * as spellApi from '@/lib/api/spell-profile';
import * as unitApi from '@/lib/api/unit-profile';
import * as worldApi from '@/lib/api/world';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { DRAFT_RETRY_MS } from '@/lib/hooks/common/save/draft-machine';
import { useVersionedDraft } from '@/lib/hooks/common/save/useVersionedDraft';
import { useScenarioDraft } from '@/lib/hooks/scenario';
import { useSpellProfileDraft } from '@/lib/hooks/spells/useSpellProfileDraft';
import { useUnitProfileDraft } from '@/lib/hooks/units/useUnitProfileDraft';
import { useLocationPageDraft } from '@/lib/hooks/world/location-page/useLocationPageDraft';
import type {
    RichDoc,
    ScenarioContent,
    ScenarioPage,
} from '@/types/campaign/scenario';
import type { LocationPageResponse } from '@/types/campaign/world-location';
import type { SpellProfileResponse } from '@/types/content/spell-profile';
import type { UnitProfileResponse } from '@/types/content/unit-profile';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/scenario', () => ({
    saveScenarioContent: vi.fn(),
    getScenarioPage: vi.fn(),
}));
vi.mock('@/lib/api/unit-profile', () => ({
    saveUnitProfile: vi.fn(),
    getUnitProfile: vi.fn(),
}));
vi.mock('@/lib/api/spell-profile', () => ({
    saveSpellProfile: vi.fn(),
    getSpellProfile: vi.fn(),
}));
vi.mock('@/lib/api/world', () => ({
    saveLocationPage: vi.fn(),
    getLocationPage: vi.fn(),
    saveEnemyPage: vi.fn(),
    getEnemyPage: vi.fn(),
}));

const AUTOSAVE_MS = 1500;

type Doc = { text: string; version: number };

/** The server side of a draft: what is sent and what comes back. */
const server = {
    write: vi.fn<(sent: Doc) => Promise<{ version: number }>>(),
    read: vi.fn<() => Promise<Doc>>(),
};

interface Draft {
    text: string;
    state: string;
    error: string | null;
    edit: (text: string) => void;
    flush: () => Promise<boolean>;
    reload: () => Promise<void>;
}

const contentOf = (text: string): ScenarioContent => ({
    legend: [{ kind: 'read', label: text }],
    sections: [],
});

const textOf = (content: ScenarioContent) => content.legend[0]?.label ?? '';

const pageOf = ({ text, version }: Doc): ScenarioPage => ({
    id: 'p1',
    kind: 'scene',
    arc: null,
    title: 't',
    subtitle: null,
    status: 'draft',
    sortOrder: 0,
    characterId: null,
    version,
    updatedAt: '',
    content: contentOf(text),
});

const PAGE = pageOf({ text: 'start', version: 1 });

function useScenarioRig(): Draft {
    const draft = useScenarioDraft('c', PAGE);

    return {
        text: textOf(draft.content),
        state: draft.state,
        error: draft.error?.message ?? null,
        edit: (text) => draft.setContent(() => contentOf(text)),
        flush: draft.flush,
        reload: draft.reload,
    };
}

function useVersionedRig(): Draft {
    const draft = useVersionedDraft<{ text: string }, Doc>({
        initial: { values: { text: 'start' }, version: 1, readOnly: false },
        io: {
            write: async ({ expectedVersion, text = '' }) => ({
                text,
                ...(await server.write({ text, version: expectedVersion })),
            }),
            read: () => server.read(),
            valuesOf: ({ text }) => ({ text }),
            versionOf: ({ version }) => version,
            onSaved: () => {},
            onReloaded: () => {},
        },
        autosaveMs: AUTOSAVE_MS,
        text: {
            notSaved: 'scenario.draft.notSaved',
            reloadFailed: 'scenario.draft.reloadFailed',
        },
    });

    return {
        text: draft.values.text,
        state: draft.status.state,
        error: draft.status.error,
        edit: (text) => draft.edit({ text }),
        ...draft.actions,
    };
}

const docOf = (text: string): RichDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const loreText = (lore: RichDoc) => lore.content[0]?.content?.[0]?.text ?? '';

const richOf = ({ text }: Doc) => ({
    lore: docOf(text),
    facts: { tags: [], fields: [], text: docOf('') },
    gallery: [],
});

const profileOf = (doc: Doc) => ({
    profile: { ...richOf(doc), version: doc.version },
    canEdit: true,
});

const locationOf = (doc: Doc) =>
    ({
        page: {
            ...richOf(doc),
            bannerUrl: null,
            kind: null,
            inside: docOf(''),
            battleIds: [],
            trackIds: [],
            version: doc.version,
        },
        canEdit: true,
    }) as unknown as LocationPageResponse;

const START = { text: 'start', version: 1 };

const UNIT = { ...profileOf(START) } as unknown as UnitProfileResponse;

const SPELL = { ...profileOf(START) } as unknown as SpellProfileResponse;

const LOCATION = locationOf(START);

type RichDraft =
    | ReturnType<typeof useUnitProfileDraft>
    | ReturnType<typeof useLocationPageDraft>;

const richRig = (draft: RichDraft): Draft => ({
    text: loreText(draft.values.lore),
    state: draft.status.state,
    error: draft.status.error,
    edit: (text) => draft.edit({ lore: docOf(text) }),
    ...draft.actions,
});

function useUnitRig() {
    return richRig(
        useUnitProfileDraft({ campaignId: 'c', unitId: 'u', response: UNIT })
    );
}

function useSpellRig() {
    return richRig(
        useSpellProfileDraft({ campaignId: 'c', spellId: 's', response: SPELL })
    );
}

function useLocationRig() {
    return richRig(
        useLocationPageDraft({
            campaignId: 'c',
            subject: { kind: 'marker', id: 'm' },
            response: LOCATION,
        })
    );
}

/** Wires the api of a rich-page editor to the fake server. */
const serveRich = <R,>(
    save: (
        ...args: [string, string, { expectedVersion: number; lore?: RichDoc }]
    ) => Promise<R>,
    get: (...args: [string, string]) => Promise<R>,
    responseOf: (doc: Doc) => unknown
) => {
    vi.mocked(save).mockImplementation(async (_c, _id, body) => {
        const text = body.lore ? loreText(body.lore) : '';

        const { version } = await server.write({
            text,
            version: body.expectedVersion,
        });

        return responseOf({ text, version }) as R;
    });
    vi.mocked(get).mockImplementation(
        async () => responseOf(await server.read()) as R
    );
};

const confirm = vi.fn(async () => false);

const mount = (useRig: () => Draft) => {
    const client = new QueryClient();

    return renderHook(useRig, {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                <ConfirmContext.Provider value={confirm}>
                    {children}
                </ConfirmContext.Provider>
            </QueryClientProvider>
        ),
    });
};

const wait = (ms = AUTOSAVE_MS) => act(() => vi.advanceTimersByTimeAsync(ms));

const deferred = <T,>() => {
    let resolve: (value: T) => void = () => {};

    let reject: (reason: unknown) => void = () => {};

    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return { promise, resolve, reject };
};

const closesTab = () => {
    const event = new Event('beforeunload', { cancelable: true });

    window.dispatchEvent(event);

    return !event.defaultPrevented;
};

const conflict = () => new ApiError('conflict', 409, '/x');

/** True when the click on a link to another page was held back by a question. */
const asksOnLink = () => {
    const link = document.body.appendChild(document.createElement('a'));

    link.setAttribute('href', '/campaigns/x');
    // happy-dom would follow it and move the test to that page
    link.addEventListener('click', (e) => e.preventDefault());
    confirm.mockClear();
    link.click();
    link.remove();

    return confirm.mock.calls.length > 0;
};

/** Clicks a link and agrees to lose the text; `during` runs while the question is open. */
const leaveByLink = async (during = () => {}) => {
    const answer = deferred<boolean>();

    confirm.mockReturnValueOnce(answer.promise);
    expect(asksOnLink()).toBe(true);
    act(during);
    answer.resolve(true);
    await wait(0);
};

describe.each([
    ['useScenarioDraft', useScenarioRig, 'scenario.draft'],
    ['useVersionedDraft', useVersionedRig, 'scenario.draft'],
    ['useUnitProfileDraft', useUnitRig, 'richPage.draft'],
    ['useSpellProfileDraft', useSpellRig, 'richPage.draft'],
    ['useLocationPageDraft', useLocationRig, 'richPage.draft'],
])('draft contract: %s', (_name, useRig, ns) => {
    beforeEach(() => {
        vi.useFakeTimers();
        server.write.mockImplementation(async ({ version }) => ({
            version: version + 1,
        }));
        server.read.mockResolvedValue({ text: 'fresh', version: 9 });
        vi.mocked(scenarioApi.saveScenarioContent).mockImplementation(
            (_c, _p, { expectedVersion, content }) =>
                server.write({
                    text: textOf(content),
                    version: expectedVersion,
                })
        );
        vi.mocked(scenarioApi.getScenarioPage).mockImplementation(async () =>
            pageOf(await server.read())
        );
        serveRich(unitApi.saveUnitProfile, unitApi.getUnitProfile, profileOf);
        serveRich(
            spellApi.saveSpellProfile,
            spellApi.getSpellProfile,
            profileOf
        );
        serveRich(
            worldApi.saveLocationPage,
            worldApi.getLocationPage,
            locationOf
        );
    });

    afterEach(async () => {
        cleanup();
        // the unmounted draft writes its rest before the mocks are reset
        await vi.advanceTimersByTimeAsync(0);
        document.body.innerHTML = '';
        vi.useRealTimers();
        vi.resetAllMocks();
        confirm.mockResolvedValue(false);
    });

    it('debounces edits into one write of the last text', async () => {
        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait(AUTOSAVE_MS - 1);
        act(() => result.current.edit('ab'));
        await wait(AUTOSAVE_MS - 1);

        expect(result.current.state).toBe('dirty');
        expect(server.write).not.toHaveBeenCalled();

        await wait(1);

        expect(server.write.mock.calls).toEqual([[{ text: 'ab', version: 1 }]]);
        expect(result.current).toMatchObject({ text: 'ab', state: 'saved' });
    });

    it('an edit during a save waits for it and goes with the new version', async () => {
        const first = deferred<{ version: number }>();

        server.write.mockReturnValueOnce(first.promise);

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        expect(result.current.state).toBe('saving');

        act(() => result.current.edit('ab'));
        await wait();
        expect(server.write).toHaveBeenCalledOnce();

        await act(async () => first.resolve({ version: 2 }));

        expect(server.write.mock.lastCall).toEqual([
            { text: 'ab', version: 2 },
        ]);
        expect(result.current).toMatchObject({ text: 'ab', state: 'saved' });
    });

    it('leaving with fresh keystrokes writes them at once', async () => {
        const { result, unmount } = mount(useRig);

        act(() => result.current.edit('last'));
        unmount();
        await wait(0);

        expect(server.write.mock.calls).toEqual([
            [{ text: 'last', version: 1 }],
        ]);
    });

    it('leaving during a save writes the keystrokes typed after it started', async () => {
        const first = deferred<{ version: number }>();

        server.write.mockReturnValueOnce(first.promise);

        const { result, unmount } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        act(() => result.current.edit('ab'));
        unmount();
        first.resolve({ version: 2 });
        await wait(0);

        expect(server.write.mock.lastCall).toEqual([
            { text: 'ab', version: 2 },
        ]);
    });

    it('a second flush answers only when the write of the first one ends', async () => {
        const [first, second] = [
            deferred<{ version: number }>(),
            deferred<{ version: number }>(),
        ];

        server.write
            .mockReturnValueOnce(first.promise)
            .mockReturnValueOnce(second.promise);

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        act(() => result.current.edit('ab'));
        // the autosave of the tail and the button wait for the same write
        await wait();

        const done = vi.fn();

        act(() => void result.current.flush().then(done));
        first.resolve({ version: 2 });
        await wait(0);
        expect(server.write).toHaveBeenCalledTimes(2);
        expect(done).not.toHaveBeenCalled();

        second.resolve({ version: 3 });
        await wait(0);
        expect(done).toHaveBeenCalledWith(true);
        expect(server.write).toHaveBeenCalledTimes(2);
    });

    it('a conflict keeps the text and stops writing until a reload', async () => {
        server.write.mockRejectedValueOnce(conflict());

        const { result } = mount(useRig);

        act(() => result.current.edit('mine'));
        await wait();
        expect(result.current).toMatchObject({
            text: 'mine',
            state: 'conflict',
        });

        act(() => result.current.edit('mine too'));
        await wait(AUTOSAVE_MS * 4);
        expect(await act(() => result.current.flush())).toBe(false);
        expect(server.write).toHaveBeenCalledOnce();

        await act(() => result.current.reload());
        expect(result.current).toMatchObject({ text: 'fresh', state: 'saved' });

        act(() => result.current.edit('next'));
        await wait();
        expect(server.write.mock.lastCall).toEqual([
            { text: 'next', version: 9 },
        ]);
    });

    it('a failed reload keeps the text and the conflict', async () => {
        server.write.mockRejectedValueOnce(conflict());
        server.read.mockRejectedValueOnce(new Error('net'));

        const { result } = mount(useRig);

        act(() => result.current.edit('mine'));
        await wait();
        await act(() => result.current.reload());

        expect(result.current).toMatchObject({
            text: 'mine',
            state: 'conflict',
            error: `${ns}.reloadFailed`,
        });
    });

    it.each([400, 413])('a rejected text (%i) shows why', async (status) => {
        server.write.mockRejectedValueOnce(new ApiError('why', status, '/x'));

        const { result } = mount(useRig);

        act(() => result.current.edit('bad'));
        await wait();

        expect(result.current).toMatchObject({ state: 'error', error: 'why' });
    });

    it('after a failure the next edit carries the unsaved text', async () => {
        server.write.mockRejectedValueOnce(new ApiError('x', 500, '/x'));

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        expect(result.current).toMatchObject({
            state: 'error',
            error: `${ns}.notSaved`,
        });

        act(() => result.current.edit('ab'));
        await wait();
        expect(server.write.mock.lastCall).toEqual([
            { text: 'ab', version: 1 },
        ]);
        expect(result.current).toMatchObject({ state: 'saved', error: null });
    });

    it('closing the tab asks while anything is unsaved', async () => {
        const { result } = mount(useRig);

        expect(closesTab()).toBe(true);

        act(() => result.current.edit('a'));
        expect(closesTab()).toBe(false);

        const first = deferred<{ version: number }>();

        server.write.mockReturnValueOnce(first.promise);
        await wait();
        expect(result.current.state).toBe('saving');
        expect(closesTab()).toBe(false);

        await act(async () => first.resolve({ version: 2 }));
        expect(closesTab()).toBe(true);
    });

    it.each([
        ['error', () => new ApiError('x', 500, '/x')],
        ['conflict', conflict],
    ])('closing the tab asks in the %s state', async (state, failure) => {
        server.write.mockRejectedValueOnce(failure());

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();

        expect(result.current.state).toBe(state);
        expect(closesTab()).toBe(false);
    });

    it.each([
        ['error', () => new ApiError('x', 500, '/x')],
        ['conflict', conflict],
    ])('a link asks in the %s state', async (state, failure) => {
        server.write.mockRejectedValueOnce(failure());

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        expect(asksOnLink()).toBe(false);

        await wait();
        expect(result.current.state).toBe(state);
        expect(asksOnLink()).toBe(true);

        await act(() => result.current.reload());
        expect(asksOnLink()).toBe(false);
    });

    it('a write that never reached the server is repeated once', async () => {
        server.write
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockRejectedValueOnce(new TypeError('Failed to fetch'));

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        expect(result.current.state).toBe('error');

        await wait(DRAFT_RETRY_MS);
        expect(server.write).toHaveBeenCalledTimes(2);
        expect(result.current.state).toBe('error');

        await wait(DRAFT_RETRY_MS * 5);
        expect(server.write).toHaveBeenCalledTimes(2);

        act(() => result.current.edit('ab'));
        await wait();
        expect(result.current).toMatchObject({ text: 'ab', state: 'saved' });
    });

    it('the repeat saves the text without the DM', async () => {
        server.write.mockRejectedValueOnce(new TypeError('Failed to fetch'));

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        await wait(DRAFT_RETRY_MS);

        expect(server.write.mock.lastCall).toEqual([{ text: 'a', version: 1 }]);
        expect(result.current).toMatchObject({ state: 'saved', error: null });
    });

    it('leaving with the connection down still gets the repeat', async () => {
        server.write.mockRejectedValueOnce(new TypeError('Failed to fetch'));

        const { result, unmount } = mount(useRig);

        act(() => result.current.edit('last'));
        unmount();
        await wait(DRAFT_RETRY_MS);

        expect(server.write.mock.calls).toEqual([
            [{ text: 'last', version: 1 }],
            [{ text: 'last', version: 1 }],
        ]);
    });

    it.each([
        ['no answer', () => new TypeError('Failed to fetch')],
        ['a refusal', () => new ApiError('x', 500, '/x')],
    ])(
        'leaving without saving after %s writes nothing',
        async (_n, failure) => {
            server.write.mockRejectedValueOnce(failure());

            const { result, unmount } = mount(useRig);

            act(() => result.current.edit('unwanted'));
            await wait();
            await leaveByLink();

            unmount();
            await wait(DRAFT_RETRY_MS * 2);

            expect(server.write).toHaveBeenCalledOnce();
        }
    );

    it('a repeat that fails after the choice to leave is the last one', async () => {
        const late = deferred<never>();

        server.write
            .mockRejectedValueOnce(new ApiError('x', 500, '/x'))
            .mockReturnValueOnce(late.promise);

        const { result, unmount } = mount(useRig);

        act(() => result.current.edit('unwanted'));
        await wait();
        await leaveByLink(() => void result.current.flush());
        unmount();
        late.reject(new TypeError('Failed to fetch'));
        await wait(DRAFT_RETRY_MS * 2);

        expect(server.write).toHaveBeenCalledTimes(2);
    });

    it('staying in the question keeps the text and the repeat', async () => {
        server.write.mockRejectedValueOnce(new TypeError('Failed to fetch'));

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        expect(asksOnLink()).toBe(true);
        await wait(DRAFT_RETRY_MS);

        expect(result.current).toMatchObject({ text: 'a', state: 'saved' });
    });

    it('an edit after the choice to leave is saved again', async () => {
        server.write.mockRejectedValueOnce(new ApiError('x', 500, '/x'));

        const { result } = mount(useRig);

        act(() => result.current.edit('a'));
        await wait();
        await leaveByLink();
        act(() => result.current.edit('ab'));
        await wait();

        expect(result.current).toMatchObject({ text: 'ab', state: 'saved' });
    });

    it.each([400, 500])(
        'an answered failure (%i) is not repeated',
        async (status) => {
            server.write.mockRejectedValueOnce(new ApiError('x', status, '/x'));

            const { result } = mount(useRig);

            act(() => result.current.edit('a'));
            await wait();
            await wait(DRAFT_RETRY_MS * 2);

            expect(server.write).toHaveBeenCalledOnce();
            expect(result.current.state).toBe('error');
        }
    );

    describe('a write whose answer got lost', () => {
        let stored: Doc;

        const take = ({ text, version }: Doc) => {
            if (version !== stored.version) throw conflict();

            stored = { text, version: version + 1 };

            return { version: stored.version };
        };

        /** The next write is committed; its answer does not come. */
        const loseAnswer = (failure: () => Error) =>
            server.write.mockImplementationOnce(async (sent) => {
                take(sent);
                throw failure();
            });

        const offline = () => new TypeError('Failed to fetch');

        const failures: [string, () => Error][] = [
            ['the network', offline],
            ['a 500', () => new ApiError('x', 500, '/x')],
            ['a 504', () => new ApiError('x', 504, '/x')],
        ];

        beforeEach(() => {
            stored = { ...START };
            server.write.mockImplementation(async (sent) => take(sent));
            server.read.mockImplementation(async () => stored);
        });

        it('is taken as saved by the repeat', async () => {
            loseAnswer(offline);

            const { result } = mount(useRig);

            act(() => result.current.edit('a'));
            await wait();
            await wait(DRAFT_RETRY_MS);

            expect(result.current).toMatchObject({
                text: 'a',
                state: 'saved',
                error: null,
            });
            expect(stored.text).toBe('a');

            act(() => result.current.edit('ab'));
            await wait();
            expect(stored.text).toBe('ab');
            expect(result.current.state).toBe('saved');
        });

        it.each(failures)(
            'keeps the text typed after %s failed',
            async (_n, failure) => {
                loseAnswer(failure);

                const { result } = mount(useRig);

                act(() => result.current.edit('a'));
                await wait();
                act(() => result.current.edit('a and more'));
                await wait();

                expect(result.current).toMatchObject({
                    text: 'a and more',
                    state: 'saved',
                });
                expect(stored.text).toBe('a and more');
            }
        );

        it('is remembered through later writes that never arrived', async () => {
            loseAnswer(offline);
            server.write
                .mockRejectedValueOnce(offline())
                .mockRejectedValueOnce(offline());

            const { result } = mount(useRig);

            act(() => result.current.edit('a'));
            await wait();
            act(() => result.current.edit('ab'));
            await wait();
            await wait(DRAFT_RETRY_MS);
            act(() => result.current.edit('abc'));
            await wait();

            expect(result.current).toMatchObject({
                text: 'abc',
                state: 'saved',
            });
            expect(stored.text).toBe('abc');
        });

        it.each(failures)(
            'does not hide a change made on top of it (%s)',
            async (_n, failure) => {
                loseAnswer(failure);

                const { result } = mount(useRig);

                act(() => result.current.edit('a'));
                await wait();
                stored = { text: 'theirs', version: 3 };
                act(() => result.current.edit('ab'));
                await wait(DRAFT_RETRY_MS);

                expect(result.current).toMatchObject({
                    text: 'ab',
                    state: 'conflict',
                });
                expect(stored.text).toBe('theirs');
            }
        );

        it('does not take the write of another person for its own', async () => {
            server.write.mockRejectedValueOnce(offline());

            const { result } = mount(useRig);

            act(() => result.current.edit('a'));
            await wait();
            stored = { text: 'theirs', version: 2 };
            await wait(DRAFT_RETRY_MS);

            expect(result.current).toMatchObject({
                text: 'a',
                state: 'conflict',
            });
            expect(stored.text).toBe('theirs');
        });

        it('asks again when the stored document cannot be read', async () => {
            loseAnswer(offline);
            server.read.mockRejectedValueOnce(offline());

            const { result } = mount(useRig);

            act(() => result.current.edit('a'));
            await wait();
            await wait(DRAFT_RETRY_MS);
            expect(result.current.state).toBe('error');

            act(() => result.current.edit('ab'));
            await wait();
            expect(result.current).toMatchObject({
                text: 'ab',
                state: 'saved',
            });
            expect(stored.text).toBe('ab');
        });

        it('does not stop the last write of a page being left', async () => {
            loseAnswer(() => new ApiError('x', 504, '/x'));

            const { result, unmount } = mount(useRig);

            act(() => result.current.edit('a'));
            await wait();
            act(() => result.current.edit('last'));
            unmount();
            await wait(0);

            expect(stored.text).toBe('last');
        });

        it('reads nothing while every answer arrives', async () => {
            const { result } = mount(useRig);

            act(() => result.current.edit('a'));
            await wait();
            act(() => result.current.edit('ab'));
            await wait();

            expect(server.read).not.toHaveBeenCalled();
        });
    });
});
