// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

const rendered = vi.hoisted(() => ({
    props: {} as { onEscape?: (e: KeyboardEvent) => void },
}));

vi.mock('@tiptap/react', () => ({
    ReactRenderer: class {
        constructor(_: unknown, options: { props: typeof rendered.props }) {
            rendered.props = options.props;
        }

        element = document.createElement('div');

        ref = null;

        updateProps = vi.fn();

        destroy = vi.fn();
    },
}));
vi.mock('@/components/scenario/editor/rich-text/MentionList', () => ({
    MentionList: () => null,
}));

import { mentionSuggestion } from '@/components/scenario/editor/rich-text/mention-suggestion';

const lifecycle = () => {
    const render = mentionSuggestion(async () => [])?.render?.();

    if (!render) throw new Error('no render');

    return render;
};

const props = (
    rect: { left: number; top: number; bottom: number } | null,
    coords = { left: 5, top: 5, bottom: 20 }
) =>
    ({
        clientRect: rect && (() => rect),
        editor: { view: { coordsAtPos: () => coords } },
        range: { from: 0, to: 1 },
    }) as never;

afterEach(() => {
    document.body.innerHTML = '';
});

describe('mentionSuggestion render', () => {
    it('кладе список під каретку з position: fixed', () => {
        const r = lifecycle();

        r.onStart?.(props({ left: 100, top: 200, bottom: 220 }));

        const el = document.body.firstElementChild as HTMLElement;

        expect(el.style.position).toBe('fixed');
        expect(el.style.left).toBe('100px');
        expect(el.style.top).toBe('226px');

        r.onUpdate?.(props({ left: 120, top: 300, bottom: 320 }));
        expect(el.style.left).toBe('120px');
        expect(el.style.top).toBe('326px');
    });

    it('без clientRect бере координати каретки з редактора', () => {
        const r = lifecycle();

        r.onStart?.(props(null));

        const el = document.body.firstElementChild as HTMLElement;

        expect(el.style.position).toBe('fixed');
        expect(el.style.left).toBe('5px');
        expect(el.style.top).toBe('26px');
    });

    it('біля нижнього краю відкривається над кареткою, а правий край затискається', () => {
        const r = lifecycle();

        r.onStart?.(
            props({
                left: window.innerWidth - 10,
                top: window.innerHeight - 30,
                bottom: window.innerHeight - 10,
            })
        );

        const el = document.body.firstElementChild as HTMLElement;

        expect(Number.parseFloat(el.style.top)).toBe(
            window.innerHeight - 30 - 6 - 288
        );
        expect(Number.parseFloat(el.style.left)).toBe(
            window.innerWidth - 288 - 6
        );
    });

    it('використовує виміряну висоту списку для відкриття над кареткою', () => {
        const r = lifecycle();

        const rect = {
            left: 10,
            top: window.innerHeight - 150,
            bottom: window.innerHeight - 130,
        };

        const height = vi
            .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
            .mockReturnValue(100);

        r.onStart?.(props(rect));

        const el = document.body.firstElementChild as HTMLElement;

        expect(Number.parseFloat(el.style.top)).toBe(
            window.innerHeight - 130 + 6
        );

        height.mockReturnValue(160);
        r.onUpdate?.(props(rect));
        expect(Number.parseFloat(el.style.top)).toBe(
            window.innerHeight - 150 - 6 - 160
        );
        height.mockRestore();
    });
});

describe('mentionSuggestion Escape', () => {
    it('closes the list and takes the key before the layers above', () => {
        const dom = document.body.appendChild(document.createElement('div'));

        const dispatch = vi.fn();

        const tr = { setMeta: vi.fn(() => tr) };

        const r = lifecycle();

        r.onStart?.({
            clientRect: () => ({ left: 0, top: 0, bottom: 0 }),
            editor: { view: { dom, dispatch, state: { tr } } },
            range: { from: 0, to: 1 },
        } as never);

        const event = {
            target: dom,
            preventDefault: vi.fn(),
            stopPropagation: vi.fn(),
        };

        rendered.props.onEscape?.(event as never);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(event.stopPropagation).toHaveBeenCalled();
        expect(dispatch).toHaveBeenCalledOnce();
        expect(document.body.children).toHaveLength(1);
    });
});
