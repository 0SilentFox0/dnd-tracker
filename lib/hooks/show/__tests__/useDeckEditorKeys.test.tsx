// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDeckEditorKeys } from '../useDeckEditorKeys';

afterEach(cleanup);

function setup() {
    const actions = {
        step: vi.fn(),
        move: vi.fn(),
        remove: vi.fn(),
        save: vi.fn(),
    };

    function Host() {
        useDeckEditorKeys(actions);

        return <input data-testid="field" />;
    }

    const view = render(<Host />);

    return { actions, ...view };
}

describe('useDeckEditorKeys', () => {
    it('arrows step, Alt+arrows move', () => {
        const { actions } = setup();

        fireEvent.keyDown(window, { key: 'ArrowRight' });
        fireEvent.keyDown(window, { key: 'ArrowLeft' });
        fireEvent.keyDown(window, { key: 'ArrowRight', altKey: true });
        fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });

        expect(actions.step.mock.calls).toEqual([[1], [-1]]);
        expect(actions.move.mock.calls).toEqual([[1], [-1]]);
    });

    it('vertical arrows step, Alt+vertical arrows move', () => {
        const { actions } = setup();

        fireEvent.keyDown(window, { key: 'ArrowDown' });
        fireEvent.keyDown(window, { key: 'ArrowUp' });
        fireEvent.keyDown(window, { key: 'ArrowDown', altKey: true });
        fireEvent.keyDown(window, { key: 'ArrowUp', altKey: true });

        expect(actions.step.mock.calls).toEqual([[1], [-1]]);
        expect(actions.move.mock.calls).toEqual([[1], [-1]]);
    });

    it('Delete and Backspace remove', () => {
        const { actions } = setup();

        fireEvent.keyDown(window, { key: 'Delete' });
        fireEvent.keyDown(window, { key: 'Backspace' });

        expect(actions.remove).toHaveBeenCalledTimes(2);
    });

    it('Ctrl/Cmd+S saves and prevents the browser dialog', () => {
        const { actions } = setup();

        expect(fireEvent.keyDown(window, { key: 's', ctrlKey: true })).toBe(false);
        fireEvent.keyDown(window, { key: 'S', metaKey: true });

        expect(actions.save).toHaveBeenCalledTimes(2);
    });

    it('ignores already-handled events, alertdialogs and active sorts', () => {
        const { actions } = setup();

        const handled = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            cancelable: true,
        });

        handled.preventDefault();
        window.dispatchEvent(handled);
        expect(actions.step).not.toHaveBeenCalled();

        const alert = document.createElement('div');

        alert.setAttribute('role', 'alertdialog');
        document.body.append(alert);
        fireEvent.keyDown(window, { key: 's', ctrlKey: true });
        fireEvent.keyDown(window, { key: 'Delete' });
        alert.remove();
        expect(actions.save).not.toHaveBeenCalled();
        expect(actions.remove).not.toHaveBeenCalled();

        const thumb = document.createElement('button');

        thumb.setAttribute('aria-roledescription', 'sortable');
        thumb.setAttribute('aria-pressed', 'true');
        document.body.append(thumb);
        fireEvent.keyDown(window, { key: 'Delete' });
        fireEvent.keyDown(window, { key: 'ArrowRight' });
        thumb.remove();
        expect(actions.remove).not.toHaveBeenCalled();
        expect(actions.step).not.toHaveBeenCalled();
    });

    it('Delete key-repeat removes only once', () => {
        const { actions } = setup();

        fireEvent.keyDown(window, { key: 'Delete' });
        fireEvent.keyDown(window, { key: 'Delete', repeat: true });

        expect(actions.remove).toHaveBeenCalledTimes(1);
    });

    it('is ignored while typing in an input', () => {
        const { actions, getByTestId } = setup();

        const field = getByTestId('field');

        fireEvent.keyDown(field, { key: 'ArrowRight' });
        fireEvent.keyDown(field, { key: 'Delete' });
        fireEvent.keyDown(field, { key: 's', ctrlKey: true });

        expect(actions.step).not.toHaveBeenCalled();
        expect(actions.remove).not.toHaveBeenCalled();
        expect(actions.save).not.toHaveBeenCalled();
    });

    it('Ctrl/Cmd+S never reaches the browser, even where it does not save', () => {
        const { actions, getByTestId } = setup();

        expect(
            fireEvent.keyDown(getByTestId('field'), { key: 's', metaKey: true })
        ).toBe(false);

        const dialog = document.createElement('div');

        dialog.setAttribute('role', 'dialog');
        document.body.append(dialog);

        expect(fireEvent.keyDown(window, { key: 's', ctrlKey: true })).toBe(false);

        dialog.remove();
        expect(actions.save).not.toHaveBeenCalled();
    });
});
