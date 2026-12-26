// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideInspector } from '../SlideInspector';

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));
vi.mock('@/components/music/TrackPicker', () => ({ TrackPicker: () => null }));
vi.mock('@/lib/hooks/music', () => ({ useTracks: () => ({ data: [] }) }));
vi.mock('../../AudiencePicker', () => ({ AudiencePicker: () => null }));
vi.mock('../../inspector/LayerList', () => ({ LayerList: () => null }));

afterEach(cleanup);

const slide = { id: 's1', imageUrl: 'https://x.supabase.co/a.webp' };

const setup = (variant: 'panel' | 'dialog') => {
    const actions = { dispatch: vi.fn(), close: vi.fn() };

    render(
        <SlideInspector
            campaignId="c1"
            slide={{ slide, index: 0 }}
            actions={actions}
            variant={variant}
        />
    );

    return actions;
};

describe('SlideInspector', () => {
    it('panel dispatches update live and has no Done button', () => {
        const { dispatch } = setup('panel');

        fireEvent.change(screen.getByLabelText('show.slideDialog.title'), {
            target: { value: ' Hello ' },
        });

        expect(dispatch).toHaveBeenCalledWith({
            type: 'update',
            id: 's1',
            patch: expect.objectContaining({ title: 'Hello' }),
        });
        expect(screen.queryByText('show.slideDialog.done')).toBeNull();
    });

    it('dialog dispatches only on Done, then closes', () => {
        const { dispatch, close } = setup('dialog');

        fireEvent.change(screen.getByLabelText('show.slideDialog.title'), {
            target: { value: 'Hello' },
        });

        expect(dispatch).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText('show.slideDialog.done'));

        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                patch: expect.objectContaining({ title: 'Hello' }),
            })
        );
        expect(close).toHaveBeenCalled();
    });

    it('panel does not push an empty text slide into the draft', () => {
        const actions = { dispatch: vi.fn(), close: vi.fn() };

        render(
            <SlideInspector
                campaignId="c1"
                slide={{
                    slide: { id: 't1', kind: 'text', text: 'Hi' },
                    index: 0,
                }}
                actions={actions}
                variant="panel"
            />
        );

        fireEvent.change(screen.getByLabelText('show.slideDialog.text'), {
            target: { value: '  ' },
        });

        expect(actions.dispatch).not.toHaveBeenCalled();
    });

    it('splits the form into icon tabs with hints, Content first and named in the heading', () => {
        setup('panel');

        const tabs = screen.getAllByRole('tab');

        expect(tabs.map((tab) => tab.title)).toEqual([
            'showEditor.workspace.sections.content',
            'showEditor.workspace.sections.music',
            'show.audience.label',
            'showEditor.look.title',
            'showEditor.during.title',
        ]);
        expect(tabs[0].dataset.state).toBe('active');
        expect(
            screen.getByRole('heading', { level: 3 }).textContent
        ).toBe('showEditor.workspace.sections.content');

        fireEvent.mouseDown(tabs[1]);

        expect(tabs[1].dataset.state).toBe('active');
        expect(
            screen.getByRole('heading', { level: 3 }).textContent
        ).toBe('showEditor.workspace.sections.music');
    });

    it('shows a hint when nothing is selected', () => {
        render(
            <SlideInspector
                campaignId="c1"
                slide={null}
                actions={{ dispatch: vi.fn(), close: vi.fn() }}
                variant="panel"
            />
        );

        expect(
            screen.getByText('showEditor.workspace.inspectorEmpty')
        ).toBeTruthy();
    });

    it('panel resyncs after an external reset and dispatches only the changed field', () => {
        const actions = { dispatch: vi.fn(), close: vi.fn() };

        const view = (s: { id: string; title?: string }, revision: number) => (
            <SlideInspector
                campaignId="c1"
                slide={{ slide: s, index: 0 }}
                actions={actions}
                variant="panel"
                revision={revision}
            />
        );

        const { rerender } = render(view({ ...slide, title: 'Old' }, 0));

        const input = () =>
            screen.getByLabelText('show.slideDialog.title') as HTMLInputElement;

        expect(input().value).toBe('Old');

        rerender(view({ ...slide, title: 'Fresh' }, 1));
        expect(input().value).toBe('Fresh');

        fireEvent.change(input(), { target: { value: 'Fresh2' } });
        expect(actions.dispatch).toHaveBeenCalledWith({
            type: 'update',
            id: 's1',
            patch: { title: 'Fresh2' },
        });
    });

    it('dialog stages look and hidden: Cancel dispatches nothing, Done applies them', () => {
        const { dispatch, close } = setup('dialog');

        const hide = () =>
            fireEvent.click(
                screen.getByRole('switch', { name: 'showEditor.during.hidden' })
            );

        hide();
        fireEvent.click(
            screen.getByRole('button', { name: 'showEditor.look.fit.cover' })
        );

        expect(
            screen
                .getByRole('switch', { name: 'showEditor.during.hidden' })
                .getAttribute('aria-checked')
        ).toBe('true');

        fireEvent.click(screen.getByText('common.actions.cancel'));

        expect(dispatch).not.toHaveBeenCalled();
        expect(close).toHaveBeenCalled();

        cleanup();

        const second = setup('dialog');

        hide();
        fireEvent.click(
            screen.getByRole('button', { name: 'showEditor.look.fit.cover' })
        );
        fireEvent.click(screen.getByText('show.slideDialog.done'));

        expect(second.dispatch).toHaveBeenCalledTimes(1);
        expect(second.dispatch).toHaveBeenCalledWith({
            type: 'update',
            id: 's1',
            patch: expect.objectContaining({ hidden: true, fit: 'cover' }),
        });
    });

    it('hide switch dispatches hidden', () => {
        const { dispatch } = setup('panel');

        fireEvent.click(
            screen.getByRole('switch', { name: 'showEditor.during.hidden' })
        );

        expect(dispatch).toHaveBeenCalledWith({
            type: 'update',
            id: 's1',
            patch: { hidden: true },
        });
    });

    it('header menu duplicates the slide', () => {
        const dispatch = vi.fn();

        render(
            <SlideInspector
                campaignId="c1"
                slide={{ slide, index: 0 }}
                actions={{
                    dispatch,
                    close: vi.fn(),
                    menu: {
                        duplicate: (id) => dispatch({ type: 'duplicate', id }),
                    },
                }}
                variant="panel"
            />
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'showEditor.slideMenu.duplicate',
            })
        );

        expect(dispatch).toHaveBeenCalledWith({ type: 'duplicate', id: 's1' });
    });
});

describe('SlideInspector layers tab', () => {
    const layers = { tools: { selection: null }, hidden: new Set() };

    const renderWith = (s: object, withLayers: boolean) =>
        render(
            <SlideInspector
                campaignId="c1"
                slide={{ slide: s as typeof slide, index: 0 }}
                actions={{
                    dispatch: vi.fn(),
                    close: vi.fn(),
                    ...(withLayers && { layers: layers as never }),
                }}
                variant="panel"
            />
        );

    it('image slide adds a Layers tab with the count', () => {
        renderWith(
            {
                ...slide,
                layers: [
                    { id: 'l', type: 'drawing', start: 'auto', shapes: [] },
                ],
            },
            true
        );

        const layersTab = screen.getByRole('tab', { name: /layers\.tab/ });

        // the count is the badge only, not repeated in the label
        expect(layersTab.title).not.toMatch(/1/);
        expect(layersTab.textContent).toContain('1');

        const active = screen.getByRole('tab', { selected: true });

        expect(active.className).not.toContain('hud-frame-lit');
        expect(active.className).toContain('border-b-2');
    });

    it('text slide has no Layers tab', () => {
        renderWith({ id: 't', kind: 'text', text: 'hi' }, true);

        expect(screen.queryByRole('tab', { name: /layers\.tab/ })).toBeNull();
    });
});
