// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CanvasEditor } from '../CanvasEditor';

import { useCallMuteHotkey } from '@/lib/hooks/call';
import { useDeckEditorKeys, useLayerEditing } from '@/lib/hooks/show';
import type { Slide } from '@/types/media/show';

vi.mock('next/image', () => ({
    default: (p: { alt: string }) => <div role="img" aria-label={p.alt} />,
}));

afterEach(cleanup);

const slide: Slide = {
    id: 'sl',
    imageUrl: '/a.png',
    layers: [
        {
            id: 'd1',
            type: 'drawing',
            start: 'auto',
            shapes: [
                {
                    id: 'st1',
                    kind: 'rect',
                    color: 'gold',
                    width: 'm',
                    box: { x: 0.2, y: 0.2, w: 0.2, h: 0.2 },
                },
            ],
        },
    ],
};

describe('CanvasEditor', () => {
    it('Delete on a selected shape removes the shape and not the slide', () => {
        const removeSlide = vi.fn();

        const dispatch = vi.fn();

        function Harness() {
            const edit = useLayerEditing({
                editor: { dispatch, epoch: 0 },
                slide,
                notify: vi.fn(),
            });

            useDeckEditorKeys({
                step: vi.fn(),
                move: vi.fn(),
                remove: removeSlide,
                save: vi.fn(),
            });

            return (
                <>
                    <button
                        onClick={() =>
                            edit.tools.select({ layerId: 'd1', shapeId: 'st1' })
                        }
                    >
                        pick
                    </button>
                    <CanvasEditor slide={slide} edit={edit} />
                </>
            );
        }

        const { container } = render(<Harness />);

        fireEvent.click(screen.getByText('pick'));

        const root = container.children[1] as HTMLElement;

        fireEvent.keyDown(root, { key: 'Delete', code: 'Delete' });

        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'shapeRemove', shapeId: 'st1' })
        );
        expect(removeSlide).not.toHaveBeenCalled();
    });

    it('shows the style bar only for drawing tools', () => {
        function Harness() {
            const edit = useLayerEditing({
                editor: { dispatch: vi.fn(), epoch: 0 },
                slide,
                notify: vi.fn(),
            });

            return (
                <>
                    <button onClick={() => edit.tools.setTool('pen')}>pen</button>
                    <CanvasEditor slide={slide} edit={edit} />
                </>
            );
        }

        render(<Harness />);

        expect(screen.queryByRole('toolbar', { name: 'showEditor.ink.label' })).toBeNull();

        fireEvent.click(screen.getByText('pen'));

        expect(screen.getByRole('toolbar', { name: 'showEditor.ink.label' })).toBeTruthy();
    });
    it('the tool column class does not depend on the active tool', () => {
        function Harness() {
            const edit = useLayerEditing({
                editor: { dispatch: vi.fn(), epoch: 0 },
                slide,
                notify: vi.fn(),
            });

            return (
                <>
                    <button onClick={() => edit.tools.setTool('pen')}>pen</button>
                    <CanvasEditor slide={slide} edit={edit} />
                </>
            );
        }

        const { container } = render(<Harness />);

        const column = () =>
            (container.children[1] as HTMLElement).children[0] as HTMLElement;

        const before = column().className;

        fireEvent.click(screen.getByText('pen'));

        expect(column().className).toBe(before);
        expect(before).toContain('shrink-0');
    });

    it('shows the zone shape bar only for the zone tools', () => {
        function Harness() {
            const edit = useLayerEditing({
                editor: { dispatch: vi.fn(), epoch: 0 },
                slide,
                notify: vi.fn(),
            });

            return (
                <>
                    <button onClick={() => edit.tools.setTool('zoneReveal')}>
                        zone
                    </button>
                    <CanvasEditor slide={slide} edit={edit} />
                </>
            );
        }

        render(<Harness />);

        expect(screen.getAllByRole('toolbar')).toHaveLength(1);

        fireEvent.click(screen.getByText('zone'));

        expect(screen.getAllByRole('toolbar')).toHaveLength(2);
    });

    it('M does not toggle the call mic while the editor is open', () => {
        const toggle = vi.fn();

        function Harness({ open }: { open: boolean }) {
            const edit = useLayerEditing({
                editor: { dispatch: vi.fn(), epoch: 0 },
                slide,
                notify: vi.fn(),
            });

            useCallMuteHotkey(true, toggle);

            return open ? <CanvasEditor slide={slide} edit={edit} /> : null;
        }

        const { rerender } = render(<Harness open />);

        fireEvent.keyDown(window, { code: 'KeyM' });
        expect(toggle).not.toHaveBeenCalled();

        rerender(<Harness open={false} />);
        fireEvent.keyDown(window, { code: 'KeyM' });
        expect(toggle).toHaveBeenCalledOnce();
    });
});
