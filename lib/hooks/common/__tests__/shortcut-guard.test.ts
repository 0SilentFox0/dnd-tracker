// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

import { chordBlocked, shortcutBlocked } from '../shortcut-guard';

afterEach(() => {
    document.body.innerHTML = '';
});

const open = (role: string, workbench = false) => {
    const el = document.body.appendChild(document.createElement('div'));

    el.setAttribute('role', role);

    if (workbench) el.setAttribute('data-workbench', '');

    return el;
};

const key = () => new KeyboardEvent('keydown', { key: 't' });

describe('shortcut guard', () => {
    it('a workbench side panel does not block single keys', () => {
        open('dialog', true);

        expect(shortcutBlocked(key())).toBe(false);
        expect(chordBlocked(key())).toBe(false);
    });

    it('a real dialog still blocks, also next to a workbench panel', () => {
        open('dialog', true);
        open('dialog');

        expect(shortcutBlocked(key())).toBe(true);
    });

    it('an alert dialog blocks', () => {
        open('alertdialog');

        expect(shortcutBlocked(key())).toBe(true);
    });

    it('typeahead in a select blocks single keys, not chords', () => {
        const trigger = open('combobox');

        const event = new KeyboardEvent('keydown', { bubbles: true });

        trigger.dispatchEvent(event);

        expect(shortcutBlocked(event)).toBe(true);
        expect(chordBlocked(event)).toBe(false);
    });

    it('typing inside a workbench panel still blocks', () => {
        const input = open('dialog', true).appendChild(
            document.createElement('input')
        );

        const event = new KeyboardEvent('keydown', { bubbles: true });

        input.dispatchEvent(event);

        expect(shortcutBlocked(event)).toBe(true);
    });
});
