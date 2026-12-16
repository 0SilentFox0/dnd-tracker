// @vitest-environment happy-dom
import { useReducer } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useDeckWorkspace } from '../useDeckWorkspace';

import { deckDraftReducer } from '@/lib/utils/show/deck-draft';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const s = (id: string) => ({ id, imageUrl: `https://x/${id}.webp` });

function setup(ids: string[]) {
    return renderHook(() => {
        const [draft, dispatch] = useReducer(deckDraftReducer, {
            title: 'T',
            slides: ids.map(s),
        });

        const editor = { draft, dispatch } as never;

        return { draft, workspace: useDeckWorkspace(editor) };
    });
}

describe('useDeckWorkspace', () => {
    it('selects the first slide by default and null for an empty deck', () => {
        expect(setup(['a', 'b']).result.current.workspace.selectedId).toBe('a');

        const empty = setup([]).result.current.workspace;

        expect(empty.selected).toBeNull();
        expect(empty.index).toBe(-1);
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
});
