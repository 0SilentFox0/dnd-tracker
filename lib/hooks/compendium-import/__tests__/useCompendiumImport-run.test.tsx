// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    read: vi.fn(),
    preview: vi.fn(),
    confirm: vi.fn(),
    start: vi.fn(),
    invalidate: vi.fn(),
    confirming: false,
}));

vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: h.invalidate }),
}));
vi.mock('@/lib/i18n/react/use-translator', () => ({
    useTranslator: () => (key: string) => key,
}));
vi.mock('@/lib/utils/compendium-import/file', () => ({
    readCompendiumFile: h.read,
}));
vi.mock('../useCompendiumMedia', () => ({
    useCompendiumMedia: () => ({
        stop: vi.fn(),
        start: h.start,
        running: false,
        paused: false,
        progress: null,
    }),
}));
vi.mock('../useCompendiumRequests', () => ({
    useCompendiumRequests: () => ({
        preview: { isPending: false, mutateAsync: h.preview },
        confirm: { isPending: h.confirming, mutateAsync: h.confirm },
        openRun: { isPending: false },
        targets: { isError: false },
        targetList: [],
    }),
}));

import { compendiumWriteKeys } from '../keys';
import { useCompendiumImport } from '../useCompendiumImport';

const ref = (key: string) => ({ key, kind: 'spell', name: key });

const previewed = {
    token: 'tok',
    graph: [
        { key: 'a', refs: [] },
        { key: 'b', refs: [ref('a')] },
        { key: 'c', refs: [] },
    ],
    report: {
        nextActions: [
            { code: 'X', severity: 'error', path: 'a.level' },
            { code: 'Y', severity: 'error', path: 'spell[3].name' },
            { code: 'Z', severity: 'warning', path: 'c.level' },
        ],
    },
};

const mount = async () => {
    const view = renderHook(() => useCompendiumImport('c'));

    await act(() =>
        view.result.current.actions.selectFile(new File(['x'], 'a.json'))
    );

    return view;
};

type View = Awaited<ReturnType<typeof mount>>;

const runPreview = ({ result }: View) =>
    act(() => result.current.actions.runPreview());

const sent = (call: number) => h.preview.mock.calls[call][0].next;

beforeEach(() => {
    vi.resetAllMocks();
    h.confirming = false;
    h.read.mockResolvedValue({ spell: [{ name: 'Fog' }] });
    h.preview.mockResolvedValue(previewed);
});

afterEach(cleanup);

describe('useCompendiumImport preview', () => {
    it('sends the chosen categories with the options and keeps the answer', async () => {
        const view = await mount();

        act(() =>
            view.result.current.actions.setOptions({ excludedKeys: ['z'] })
        );
        await runPreview(view);

        expect(sent(0)).toEqual({
            excludedKeys: ['z'],
            categories: ['spell'],
            json: JSON.stringify({ spell: [{ name: 'Fog' }] }),
        });
        expect(view.result.current.state.preview).toBe(previewed);
        expect(view.result.current.state.input).toBe(sent(0));
        expect(view.result.current.state.error).toBe('');
    });

    it('does nothing without a file and reports a failed request', async () => {
        const empty = renderHook(() => useCompendiumImport('c'));

        await runPreview(empty);
        expect(h.preview).not.toHaveBeenCalled();

        const view = await mount();

        h.preview.mockRejectedValueOnce('down');
        await runPreview(view);
        expect(view.result.current.state.error).toBe('errors.previewFailed');
        expect(view.result.current.state.preview).toBeNull();
    });

    it('a newer preview aborts the older one, its answer is dropped', async () => {
        const view = await mount();

        let answer!: (value: unknown) => void;

        h.preview.mockReturnValueOnce(
            new Promise((resolve) => {
                answer = resolve;
            })
        );

        let first!: Promise<void>;

        act(() => {
            first = view.result.current.actions.runPreview();
        });
        await runPreview(view);
        expect(h.preview.mock.calls[0][0].signal.aborted).toBe(true);

        await act(async () => {
            answer({ ...previewed, token: 'late' });
            await first;
        });
        expect(view.result.current.state.preview?.token).toBe('tok');
    });
});

describe('useCompendiumImport exclusions', () => {
    it('one row: added to the excluded keys and previewed at once', async () => {
        const view = await mount();

        act(() =>
            view.result.current.actions.setOptions({ excludedKeys: ['z'] })
        );
        await runPreview(view);
        await act(async () => view.result.current.actions.excludeRow('c'));

        expect(view.result.current.state.options.excludedKeys).toEqual([
            'z',
            'c',
        ]);
        expect(sent(1).excludedKeys).toEqual(['z', 'c']);
    });

    it('all blocked rows: errors, what depends on them and raw source paths', async () => {
        const view = await mount();

        act(() => view.result.current.actions.excludeBlockedRows());
        expect(h.preview).not.toHaveBeenCalled();

        await runPreview(view);
        await act(async () => view.result.current.actions.excludeBlockedRows());

        expect(sent(1)).toMatchObject({
            excludedKeys: ['a', 'b'],
            excludedPaths: ['spell[3]'],
        });
    });

    it('changed options are previewed at once', async () => {
        const view = await mount();

        await act(async () =>
            view.result.current.actions.applyOptions({ overwriteKeys: ['a'] })
        );

        expect(view.result.current.state.options).toEqual({
            overwriteKeys: ['a'],
        });
        expect(sent(0).overwriteKeys).toEqual(['a']);
    });
});

describe('useCompendiumImport confirm', () => {
    const report = (pending: number) => ({
        rows: [
            { kind: 'units', status: 'update' },
            { kind: 'units', status: 'create' },
            { kind: 'spells', status: 'unchanged' },
        ],
        media: { runId: 'r', pending },
    });

    const refreshed = () =>
        h.invalidate.mock.calls.map(([filters]) => filters.queryKey);

    const ready = async () => {
        const view = await mount();

        await runPreview(view);
        act(() => view.result.current.actions.setRights(true));

        return view;
    };

    const confirm = ({ result }: View) =>
        act(() => result.current.actions.confirm());

    it('needs a preview, the rights and no request under way', async () => {
        const view = await mount();

        act(() => view.result.current.actions.setRights(true));
        await confirm(view);

        await runPreview(view);
        expect(view.result.current.state.rights).toBe(false);
        await confirm(view);

        act(() => view.result.current.actions.setRights(true));
        h.confirming = true;
        view.rerender();
        await confirm(view);

        expect(h.confirm).not.toHaveBeenCalled();
    });

    it('sends the previewed input, clears the source, starts media and refetches', async () => {
        const view = await ready();

        const { input } = view.result.current.state;

        h.confirm.mockResolvedValueOnce(report(2));
        await confirm(view);

        expect(h.confirm.mock.calls[0][0].body).toEqual({
            input,
            token: 'tok',
            idempotencyKey: expect.stringMatching(/^[\da-f-]{36}$/),
            rightsConfirmed: true,
        });
        expect(view.result.current.state).toMatchObject({
            result: report(2),
            root: null,
            file: null,
            preview: null,
            options: {},
        });
        expect(h.start).toHaveBeenCalledWith(report(2).media, [
            'units',
            'spells',
        ]);
        expect(refreshed()).toEqual(compendiumWriteKeys('c', ['units']));
    });

    it('patched rules are read again', async () => {
        const view = await mount();

        act(() =>
            view.result.current.actions.setOptions({
                rulesPatch: { classes: { enabled: true } },
            })
        );
        await runPreview(view);
        act(() => view.result.current.actions.setRights(true));
        h.confirm.mockResolvedValueOnce(report(0));
        await confirm(view);

        expect(refreshed()).toEqual(compendiumWriteKeys('c', ['units'], true));
    });

    it('the lists are refreshed even when the DM has left before the answer', async () => {
        const view = await ready();

        let answer!: (value: unknown) => void;

        h.confirm.mockReturnValueOnce(
            new Promise((resolve) => {
                answer = resolve;
            })
        );

        let sending!: Promise<void>;

        act(() => {
            sending = view.result.current.actions.confirm();
        });
        view.unmount();
        expect(h.confirm.mock.calls[0][0].signal).toBeUndefined();

        await act(async () => {
            answer(report(2));
            await sending;
        });
        expect(refreshed()).toEqual(compendiumWriteKeys('c', ['units']));
        expect(h.start).not.toHaveBeenCalled();
    });

    it('no queued media: the loop is not started', async () => {
        const view = await ready();

        h.confirm.mockResolvedValueOnce(report(0));
        await confirm(view);
        expect(h.start).not.toHaveBeenCalled();
    });

    it('a failure keeps the preview for another try with the same key', async () => {
        const view = await ready();

        h.confirm.mockRejectedValueOnce('down');
        await confirm(view);
        expect(view.result.current.state.error).toBe('errors.confirmFailed');
        expect(view.result.current.state.preview).toBe(previewed);

        h.confirm.mockResolvedValueOnce(report(0));
        await confirm(view);
        expect(view.result.current.state.error).toBe('');
        expect(h.confirm.mock.calls[1][0].body.idempotencyKey).toBe(
            h.confirm.mock.calls[0][0].body.idempotencyKey
        );
    });
});
