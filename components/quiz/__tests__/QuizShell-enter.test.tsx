// @vitest-environment happy-dom

import { createPortal } from 'react-dom';
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizShell } from '../QuizShell';

const prevented = (label: string) => {
    const el = screen.getByLabelText(label);

    const event = createEvent.keyDown(el, { key: 'Enter' });

    fireEvent(el, event);

    return event.defaultPrevented;
};

describe('QuizShell Enter key', () => {
    afterEach(cleanup);

    it('never submits the form from an input', () => {
        const own = vi.fn();

        render(
            <form>
                <QuizShell
                    header={null}
                    stepper={null}
                    preview={null}
                    footer={<button aria-label="create" />}
                >
                    <input aria-label="text" />
                    <input aria-label="number" type="number" onKeyDown={own} />
                    <textarea aria-label="area" />
                    <button type="button" aria-label="button" />
                    {createPortal(<input aria-label="dialog" />, document.body)}
                </QuizShell>
            </form>
        );

        expect(prevented('text')).toBe(true);
        expect(prevented('number')).toBe(true);
        expect(own).toHaveBeenCalledTimes(1);
        expect(prevented('area')).toBe(false);
        expect(prevented('button')).toBe(false);
        expect(prevented('create')).toBe(false);
        expect(prevented('dialog')).toBe(false);
    });
});
