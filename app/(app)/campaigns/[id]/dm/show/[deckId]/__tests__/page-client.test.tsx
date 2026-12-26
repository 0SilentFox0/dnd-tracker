// @vitest-environment happy-dom
import type { ComponentProps, ReactNode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DeckEditorPageClient } from '../page-client';

import type { CopySlidesDialog } from '@/components/show/editor/menu/CopySlidesDialog';
import type { OverlayPickerDialog } from '@/components/show/editor/overlay/OverlayPickerDialog';
import type { SlideDialog } from '@/components/show/editor/SlideDialog';
import type { DeckEditorHeader } from '@/components/show/editor/workspace/DeckEditorHeader';
import type { SlideCanvas } from '@/components/show/editor/workspace/SlideCanvas';
import type { SlideFilmstrip } from '@/components/show/editor/workspace/SlideFilmstrip';
import type { DeckEditorKeyActions } from '@/lib/hooks/show/deck-editor/useDeckEditorKeys';
import type { SlideDeck } from '@/types/media/show';

const h = vi.hoisted(() => ({
    props: {} as Record<string, unknown>,
    wide: true,
    show: null as unknown,
    push: vi.fn(),
    send: vi.fn(async () => true),
    dispatch: vi.fn(),
    save: vi.fn(async () => true),
    editor: {} as Record<string, unknown>,
    upload: {
        progress: null,
        addFiles: vi.fn(),
        replaceImage: vi.fn(),
        uploadOverlay: vi.fn(),
    },
    workspace: {} as Record<string, unknown>,
    layers: {
        actions: { addOverlay: vi.fn() },
        overlayPicker: { open: true, setOpen: vi.fn() },
    },
}));

function part(name: string) {
    return function Part(
        props: Record<string, unknown> & {
            children?: ReactNode;
            add?: ReactNode;
            footer?: ReactNode;
        }
    ) {
        h.props[name] = props;

        return (
            <div data-part={name}>
                {props.children}
                {props.add}
                {props.footer}
            </div>
        );
    };
}

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: h.push }) }));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useMediaQuery: () => h.wide,
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/show/useDecks', async (orig) => ({
    ...(await orig<object>()),
    useDeck: (_: string, __: string, o: { initial: unknown }) => ({
        data: o.initial,
    }),
}));
vi.mock('@/lib/hooks/show/deck-editor/useDeckEditor', () => ({
    useDeckEditor: () => h.editor,
}));
vi.mock('@/lib/hooks/show/deck-editor/useDeckWorkspace', () => ({
    useDeckWorkspace: () => h.workspace,
}));
vi.mock('@/lib/hooks/show/playback/useShowControl', () => ({
    useShowControl: () => ({ send: h.send, pending: false }),
}));
vi.mock('@/lib/hooks/show/playback/useShowState', () => ({
    useShowState: () => ({ show: h.show }),
}));
vi.mock('@/lib/hooks/show/slides/useSlideFileDrop', () => ({
    useSlideFileDrop: () => ({ over: false, handlers: {} }),
}));
vi.mock('@/lib/hooks/show/deck-editor/useDeckEditorKeys', () => ({
    useDeckEditorKeys: (actions: unknown) => {
        h.props.keys = actions;
    },
}));
vi.mock('@/lib/hooks/show/canvas/useLayerEditing', () => ({
    useLayerEditing: () => h.layers,
}));
vi.mock('@/components/common/shell/ToastHost', () => ({
    ToastHost: part('toasts'),
}));
vi.mock('@/components/common/states', () => ({ EmptyState: part('empty') }));
vi.mock('@/components/show/editor/menu/CopySlidesDialog', () => ({
    CopySlidesDialog: part('copy'),
}));
vi.mock('@/components/show/editor/overlay/OverlayPickerDialog', () => ({
    OverlayPickerDialog: part('overlay'),
}));
vi.mock('@/components/show/editor/SlideDialog', () => ({
    SlideDialog: part('dialog'),
}));
vi.mock('@/components/show/editor/workspace/AddSlidesMenu', () => ({
    AddSlidesMenu: part('add'),
}));
vi.mock('@/components/show/editor/workspace/DeckEditorHeader', () => ({
    DeckEditorHeader: part('header'),
}));
vi.mock('@/components/show/editor/workspace/SlideCanvas', () => ({
    SlideCanvas: part('canvas'),
}));
vi.mock('@/components/show/editor/workspace/SlideDropZone', () => ({
    SlideDropZone: part('drop'),
}));
vi.mock('@/components/show/editor/workspace/SlideFilmstrip', () => ({
    SlideFilmstrip: part('filmstrip'),
}));
vi.mock('@/components/show/editor/workspace/SlideInspector', () => ({
    SlideInspector: part('inspector'),
}));
vi.mock('@/components/show/editor/workspace/SlidePager', () => ({
    SlidePager: part('pager'),
}));

const slides = [{ id: 's1' }, { id: 's2', hidden: true }];

const deck = { id: 'd', title: 'Deck', slides } as unknown as SlideDeck;

const props = {
    header: () => h.props.header as ComponentProps<typeof DeckEditorHeader>,
    filmstrip: () =>
        h.props.filmstrip as ComponentProps<typeof SlideFilmstrip>,
    canvas: () => h.props.canvas as ComponentProps<typeof SlideCanvas>,
    dialog: () => h.props.dialog as ComponentProps<typeof SlideDialog>,
    overlay: () =>
        h.props.overlay as ComponentProps<typeof OverlayPickerDialog>,
    copy: () => h.props.copy as ComponentProps<typeof CopySlidesDialog>,
    keys: () => h.props.keys as DeckEditorKeyActions,
};

const mount = (editor: Record<string, unknown> = {}) => {
    Object.assign(h.editor, editor);

    const { container } = render(
        <DeckEditorPageClient campaignId="c" deck={deck} />
    );

    return [...container.querySelectorAll<HTMLElement>('[data-part]')].map(
        (el) => el.dataset.part
    );
};

beforeEach(() => {
    vi.clearAllMocks();
    h.wide = true;
    h.show = null;
    h.editor = {
        draft: { title: 'Deck', slides },
        dispatch: h.dispatch,
        dirty: false,
        saving: false,
        deckTooLarge: false,
        revision: 1,
        save: h.save,
        upload: h.upload,
    };
    h.workspace = {
        selected: slides[0],
        selectedId: 's1',
        index: 0,
        select: vi.fn(),
        step: vi.fn(),
        removeWithUndo: vi.fn(),
        toasts: [],
        dismissToast: vi.fn(),
    };
});

afterEach(cleanup);

describe('DeckEditorPageClient layout', () => {
    it('wide: filmstrip with a pager, canvas with layer editing, inspector', () => {
        expect(mount()).toEqual([
            'header',
            'drop',
            'filmstrip',
            'add',
            'pager',
            'canvas',
            'inspector',
            'dialog',
            'overlay',
            'copy',
            'toasts',
        ]);
        expect(props.filmstrip().orientation).toBe('vertical');
        expect(props.canvas().edit).toBe(h.layers);
        expect(props.dialog().slide).toBeNull();
    });

    it('narrow: the filmstrip goes under the canvas, no inspector', () => {
        h.wide = false;

        expect(mount()).toEqual([
            'header',
            'drop',
            'canvas',
            'filmstrip',
            'add',
            'dialog',
            'overlay',
            'copy',
            'toasts',
        ]);
        expect(props.filmstrip().orientation).toBe('horizontal');
        expect(props.canvas().edit).toBeUndefined();
    });

    it('an empty deck shows the empty state and cannot start', () => {
        h.workspace.selected = null;
        h.workspace.selectedId = null;

        const parts = mount({ draft: { title: 'Deck', slides: [] } });

        expect(parts).toContain('empty');
        expect(parts).not.toContain('canvas');
        expect(parts).not.toContain('pager');
        expect(props.header().actions.startDisabled).toBe(true);
    });

    it('opening a slide selects it; the dialog follows only on a narrow screen', () => {
        mount();
        act(() => props.filmstrip().actions.open('s2'));
        expect(h.workspace.select).toHaveBeenCalledWith('s2');
        expect(props.dialog().slide).toBeNull();
        cleanup();

        h.wide = false;
        mount();
        act(() => props.filmstrip().actions.open('s2'));
        expect(props.dialog().slide).toEqual({ slide: slides[1], index: 1 });
        act(() => props.dialog().actions.close());
        expect(props.dialog().slide).toBeNull();
    });
});

describe('DeckEditorPageClient show control', () => {
    it('starts from the header or from a slide and opens the show page', async () => {
        mount();
        await act(async () => props.header().actions.startShow());
        expect(h.save).not.toHaveBeenCalled();
        expect(h.send).toHaveBeenLastCalledWith({
            action: 'open',
            deckId: 'd',
            slideId: undefined,
        });
        expect(h.push).toHaveBeenCalledWith('/campaigns/c/show');

        await act(async () => props.filmstrip().actions.menu?.startFrom?.('s2'));
        expect(h.send).toHaveBeenLastCalledWith({
            action: 'open',
            deckId: 'd',
            slideId: 's2',
        });
    });

    it('saves unsaved changes first; a failed save or command stops the start', async () => {
        mount({ dirty: true });
        h.save.mockResolvedValueOnce(false);
        await act(async () => props.header().actions.startShow());
        expect(h.send).not.toHaveBeenCalled();

        h.send.mockResolvedValueOnce(false);
        await act(async () => props.header().actions.startShow());
        expect(h.send).toHaveBeenCalledOnce();
        expect(h.push).not.toHaveBeenCalled();
    });

    it('the cover belongs to this deck and is set or cleared by the menu', () => {
        h.show = { cover: { deckId: 'd', slide: { id: 's2' } } };
        mount();

        const cover = props.filmstrip().actions.menu?.cover;

        expect(cover?.coverId).toBe('s2');
        expect([...(cover?.savedIds ?? [])]).toEqual(['s1', 's2']);
        cover?.toggle('s2', true);
        expect(h.send).toHaveBeenLastCalledWith({ action: 'clearCover' });
        cover?.toggle('s1', false);
        expect(h.send).toHaveBeenLastCalledWith({
            action: 'setCover',
            deckId: 'd',
            slideId: 's1',
        });
        cleanup();

        h.show = { cover: { deckId: 'other', slide: { id: 's2' } } };
        mount();
        expect(props.filmstrip().actions.menu?.cover?.coverId).toBeNull();
    });
});

describe('DeckEditorPageClient slide actions', () => {
    it('the menu duplicates, hides and replaces an image', () => {
        mount();

        const { menu } = props.filmstrip().actions;

        const file = new File(['x'], 'a.png');

        menu?.duplicate?.('s1');
        menu?.toggleHidden?.('s1');
        menu?.toggleHidden?.('s2');
        menu?.replaceImage?.('s1', file);
        expect(h.dispatch.mock.calls).toEqual([
            [{ type: 'duplicate', id: 's1' }],
            [{ type: 'update', id: 's1', patch: { hidden: true } }],
            [{ type: 'update', id: 's2', patch: { hidden: false } }],
        ]);
        expect(h.upload.replaceImage).toHaveBeenCalledWith('s1', file);
    });

    it('copying opens the dialog and saves the deck only when it is dirty', async () => {
        mount();
        expect(props.copy().source).toBeNull();
        act(() => props.filmstrip().actions.menu?.copyTo?.('s2'));
        expect(props.copy().source).toEqual({
            deckId: 'd',
            slides,
            slideId: 's2',
        });
        await expect(props.copy().beforeCopy?.()).resolves.toBe(true);
        expect(h.save).not.toHaveBeenCalled();
        act(() => props.copy().onClose());
        expect(props.copy().source).toBeNull();
        cleanup();

        mount({ dirty: true });
        await props.copy().beforeCopy?.();
        expect(h.save).toHaveBeenCalledOnce();
    });

    it('a picked overlay becomes a layer and closes the picker; a failed upload keeps it open', async () => {
        mount();

        const { onPick } = props.overlay();

        h.upload.uploadOverlay.mockResolvedValueOnce(null);
        await onPick.upload(new File(['x'], 'a.png'));
        expect(h.layers.overlayPicker.setOpen).not.toHaveBeenCalled();

        h.upload.uploadOverlay.mockResolvedValueOnce({ url: 'u', aspect: 2 });
        await onPick.upload(new File(['x'], 'a.png'));
        expect(h.layers.actions.addOverlay).toHaveBeenLastCalledWith(
            { kind: 'upload', url: 'u' },
            2
        );
        expect(h.layers.overlayPicker.setOpen).toHaveBeenLastCalledWith(false);

        onPick.content({
            imageUrl: 'i',
            type: 'unit',
            id: 'x',
        } as unknown as Parameters<typeof onPick.content>[0]);
        expect(h.layers.actions.addOverlay).toHaveBeenLastCalledWith(
            { kind: 'content', url: 'i', ref: { type: 'unit', id: 'x' } },
            null
        );
        expect(h.layers.overlayPicker.setOpen).toHaveBeenCalledTimes(2);
    });

    it.each([
        ['saves a dirty deck', { dirty: true }, 1],
        ['not a clean one', {}, 0],
        ['not while saving', { dirty: true, saving: true }, 0],
        [
            'not without a title',
            { dirty: true, draft: { title: ' ', slides } },
            0,
        ],
        ['not when too large', { dirty: true, deckTooLarge: true }, 0],
    ])('keys: %s', (_, editor, saves) => {
        mount(editor);
        props.keys().save();
        expect(h.save).toHaveBeenCalledTimes(saves);
        props.keys().move(1);
        expect(h.dispatch).toHaveBeenCalledWith({
            type: 'move',
            id: 's1',
            dir: 1,
        });
        props.keys().remove();
        expect(h.workspace.removeWithUndo).toHaveBeenCalledWith('s1');
    });
});
