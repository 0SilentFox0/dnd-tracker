// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDeskKeys } from '../useDeskKeys';

afterEach(() => {
    document.body.innerHTML = '';
});

const press = (init: KeyboardEventInit, target: EventTarget = window) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    );

describe('useDeskKeys', () => {
    it('F toggles focus, J/K move sections, brackets move scenes', () => {
        const h = {
            focus: vi.fn(),
            nextSection: vi.fn(),
            prevSection: vi.fn(),
            nextScene: vi.fn(),
            prevScene: vi.fn(),
        };

        renderHook(() => useDeskKeys(h));
        press({ code: 'KeyF', key: 'f' });
        press({ code: 'KeyJ', key: 'j' });
        press({ code: 'KeyK', key: 'k' });
        press({ code: 'BracketRight', key: ']' });
        press({ code: 'BracketLeft', key: '[' });

        expect(h.focus).toHaveBeenCalledTimes(1);
        expect(h.nextSection).toHaveBeenCalledTimes(1);
        expect(h.prevSection).toHaveBeenCalledTimes(1);
        expect(h.nextScene).toHaveBeenCalledTimes(1);
        expect(h.prevScene).toHaveBeenCalledTimes(1);
    });

    it('ignores keys typed into inputs and with modifiers', () => {
        const nextSection = vi.fn();

        renderHook(() => useDeskKeys({ nextSection }));

        const input = document.createElement('input');

        document.body.appendChild(input);
        press({ code: 'KeyJ', key: 'j' }, input);
        press({ code: 'KeyJ', key: 'j', ctrlKey: true });

        expect(nextSection).not.toHaveBeenCalled();
    });

    it('? opens the cheat-sheet but not while typing', () => {
        const help = vi.fn();

        renderHook(() => useDeskKeys({ help }));
        press({ key: '?', code: 'Slash', shiftKey: true });
        expect(help).toHaveBeenCalledTimes(1);

        const input = document.createElement('input');

        document.body.appendChild(input);
        press({ key: '?', code: 'Slash', shiftKey: true }, input);
        expect(help).toHaveBeenCalledTimes(1);
    });

    it('skips actions without a handler and picks up fresh handlers', () => {
        const first = vi.fn();

        const second = vi.fn();

        const { rerender } = renderHook(
            ({ fn }) => useDeskKeys({ edit: fn }),
            { initialProps: { fn: first } }
        );

        press({ code: 'KeyT', key: 't' });
        rerender({ fn: second });
        press({ code: 'KeyE', key: 'e' });

        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);
    });

    it('Escape leaves focus mode unless something else owns it', () => {
        const exitFocus = vi.fn();

        renderHook(() => useDeskKeys({ exitFocus }));
        document.body.innerHTML =
            '<input /><div role="menu"><button id="m"></button></div><div role="dialog" data-workbench><button id="s"></button></div>';

        for (const target of ['input', '#m', '#s'])
            press({ key: 'Escape' }, document.querySelector(target) as Element);

        const handled = new KeyboardEvent('keydown', {
            key: 'Escape',
            cancelable: true,
        });

        handled.preventDefault();
        window.dispatchEvent(handled);
        expect(exitFocus).not.toHaveBeenCalled();

        press({ key: 'Escape' });
        expect(exitFocus).toHaveBeenCalledTimes(1);

        document.body.innerHTML = '<div role="alertdialog"></div>';
        press({ key: 'Escape' });
        expect(exitFocus).toHaveBeenCalledTimes(1);
    });
});
