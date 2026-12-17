// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TrackTitleInput } from '../TrackTitleInput';

afterEach(cleanup);

describe('TrackTitleInput', () => {
    it('Enter commits and closes the editor', () => {
        const onRename = vi.fn();

        const onClose = vi.fn();

        render(
            <TrackTitleInput
                track={{ title: 'Old' }}
                onRename={onRename}
                onClose={onClose}
            />
        );

        const input = screen.getByRole('textbox');

        fireEvent.change(input, { target: { value: 'New' } });
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onRename).toHaveBeenCalledWith('New');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('Enter blurs a permanent field and commits once', () => {
        const onRename = vi.fn();

        render(<TrackTitleInput track={{ title: 'Old' }} onRename={onRename} />);

        const input = screen.getByRole('textbox');

        input.focus();
        fireEvent.change(input, { target: { value: 'New' } });
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onRename).toHaveBeenCalledTimes(1);
        expect(document.activeElement).not.toBe(input);
    });

    it('Escape cancels without renaming', () => {
        const onRename = vi.fn();

        const onClose = vi.fn();

        render(
            <TrackTitleInput
                track={{ title: 'Old' }}
                onRename={onRename}
                onClose={onClose}
            />
        );

        const input = screen.getByRole('textbox');

        fireEvent.change(input, { target: { value: 'New' } });
        fireEvent.keyDown(input, { key: 'Escape' });
        fireEvent.blur(input);

        expect(onRename).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
