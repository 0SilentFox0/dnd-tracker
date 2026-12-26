// @vitest-environment happy-dom
import { useReducer } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDeckWorkspace } from '../useDeckWorkspace';

import { MAX_SLIDES_PER_DECK } from '@/lib/constants/media/show';
import { deckDraftReducer } from '@/lib/utils/show/deck-draft';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

afterEach(cleanup);

const s = (id: string) => ({ id, imageUrl: `https://x/${id}.webp` });

function setup(ids: string[]) {
    let revision = 0;

    const hook = renderHook(() => {
        const [draft, dispatch] = useReducer(deckDraftReducer, {
            title: 'T',
            slides: ids.map(s),
        });

        const editor = { draft, dispatch, revision } as never;

        return { draft, dispatch, workspace: useDeckWorkspace(editor) };
    });

    return {
        ...hook,
        bump: () => {
            revision += 1;
            hook.rerender();
        },
    };
}

describe('useDeckWorkspace', () => {
    it('selects the first slide by default and null for an empty deck', () => {
        expect(setup(['a', 'b']).result.current.workspace.selectedId).toBe('a');

        const empty = setup([]).result.current.workspace;

        expect(empty.selected).toBeNull();
        expect(empty.index).toBe(-1);
    });

    it('selects the last added slide', () => {
        const { result } = setup(['a']);

        act(() =>
            result.current.dispatch({ type: 'add', slides: [s('b'), s('c')] })
        );
        expect(result.current.workspace.selectedId).toBe('c');
    });

    it('a reset with a revision bump does not steal the selection', () => {
        const { result, bump } = setup(['a', 'b']);

        act(() => result.current.workspace.select('b'));
        act(() => {
            result.current.dispatch({
                type: 'reset',
                draft: { title: 'T', slides: ['a', 'b', 'z'].map(s) },
            });
            bump();
        });
        expect(result.current.workspace.selectedId).toBe('b');
    });

    it('steps without wrapping', () => {
        const { result } = setup(['a', 'b', 'c']);

        act(() => result.current.workspace.step(-1));
        expect(result.current.workspace.selectedId).toBe('a');

        act(() => result.current.workspace.step(1));
        act(() => result.current.workspace.step(1));
        act(() => result.current.workspace.step(1));
        expect(result.current.workspace.selectedId).toBe('c');
        expect(result.current.workspace.index).toBe(2);
    });

    it('falls back to the neighbour after removing the selected slide', () => {
        const { result } = setup(['a', 'b', 'c']);

        act(() => result.current.workspace.select('b'));
        act(() => result.current.workspace.removeWithUndo('b'));
        expect(result.current.workspace.selectedId).toBe('c');

        act(() => result.current.workspace.removeWithUndo('c'));
        expect(result.current.workspace.selectedId).toBe('a');
    });

    it('undo restores the slide at its old position', () => {
        const { result } = setup(['a', 'b', 'c']);

        act(() => result.current.workspace.removeWithUndo('b'));
        expect(result.current.draft.slides.map((x) => x.id)).toEqual([
            'a',
            'c',
        ]);

        const [toast] = result.current.workspace.toasts;

        act(() => toast.action?.onClick());
        expect(result.current.draft.slides.map((x) => x.id)).toEqual([
            'a',
            'b',
            'c',
        ]);
        expect(result.current.workspace.selectedId).toBe('b');
    });

    it('expires pending undos after a save or reset', () => {
        const { result, bump } = setup(['a', 'b', 'c']);

        act(() => result.current.workspace.removeWithUndo('b'));
        expect(result.current.workspace.toasts).toHaveLength(1);

        act(() => bump());
        expect(result.current.workspace.toasts).toHaveLength(0);
    });

    it('undo refuses a duplicate id and a full deck', () => {
        const { result, unmount } = setup(['a', 'b']);

        act(() => result.current.workspace.removeWithUndo('b'));

        const [toast] = result.current.workspace.toasts;

        act(() =>
            result.current.dispatch({ type: 'add', slides: [s('b')] })
        );
        act(() => toast.action?.onClick());
        expect(result.current.draft.slides.map((x) => x.id)).toEqual([
            'a',
            'b',
        ]);

        unmount();

        const full = setup(
            Array.from({ length: MAX_SLIDES_PER_DECK }, (_, i) => `s${i}`)
        );

        act(() => full.result.current.workspace.removeWithUndo('s0'));

        const [t2] = full.result.current.workspace.toasts;

        act(() =>
            full.result.current.dispatch({ type: 'add', slides: [s('x')] })
        );
        act(() => t2.action?.onClick());
        expect(full.result.current.draft.slides).toHaveLength(
            MAX_SLIDES_PER_DECK
        );
    });

    it('removing another slide keeps the selection and the index in step', () => {
        const { result } = setup(['a', 'b', 'c']);

        act(() => result.current.workspace.select('c'));
        act(() => result.current.workspace.removeWithUndo('a'));
        expect(result.current.workspace).toMatchObject({ selectedId: 'c', index: 1 });

        act(() => result.current.workspace.toasts[0].action?.onClick());
        expect(result.current.draft.slides.map((x) => x.id)).toEqual(['a', 'b', 'c']);
        expect(result.current.workspace.selectedId).toBe('a');
    });

    it('a slide removed elsewhere hands the selection to its place', () => {
        const { result } = setup(['a', 'b', 'c']);

        act(() => result.current.workspace.select('b'));
        act(() => result.current.dispatch({ type: 'remove', id: 'b' }));
        expect(result.current.workspace).toMatchObject({ selectedId: 'c', index: 1 });

        act(() => result.current.dispatch({ type: 'remove', id: 'c' }));
        expect(result.current.workspace).toMatchObject({ selectedId: 'a', index: 0 });
    });
});
