// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideInspector } from '../SlideInspector';

vi.mock('@/components/common/entity/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));
vi.mock('../../TrackPicker', () => ({ TrackPicker: () => null }));
vi.mock('../../AudiencePicker', () => ({ AudiencePicker: () => null }));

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
                slide={{ slide: { id: 't1', kind: 'text', text: 'Hi' }, index: 0 }}
                actions={actions}
                variant="panel"
            />
        );

        fireEvent.change(screen.getByLabelText('show.slideDialog.text'), {
            target: { value: '  ' },
        });

        expect(actions.dispatch).not.toHaveBeenCalled();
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

        expect(screen.getByText('show.workspace.inspectorEmpty')).toBeTruthy();
    });
});
