// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioToolbar } from '@/components/scenario/editor/chrome/ScenarioToolbar';
import { buildExtensions } from '@/components/scenario/editor/rich-text/extensions';
import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import { shortcutBlocked } from '@/lib/hooks/common/input/shortcut-guard';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

const editors: Editor[] = [];

const makeEditor = () => {
    const element = document.body.appendChild(document.createElement('div'));

    const editor = new Editor({
        element,
        extensions: buildExtensions(async () => []),
        content: '<p>вогонь</p>',
    });

    editors.push(editor);
    act(() => void editor.commands.setTextSelection({ from: 1, to: 4 }));

    return editor;
};

afterEach(() => {
    cleanup();
    editors.splice(0).forEach((e) => e.destroy());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

const press = (editor: Editor, init: KeyboardEventInit) =>
    fireEvent.keyDown(editor.view.dom, init);

const stubPlatform = (platform: string) =>
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);

describe('ScenarioToolbar', () => {
    it('every tool has a name and a tooltip', async () => {
        renderWithConfirm(
            <ScenarioToolbar editor={makeEditor()} onAcquaintance={() => {}} />
        );

        const tools = screen
            .getAllByRole('button')
            .filter((b) => b.classList.contains('hud-tool-cell'));

        expect(tools.map((b) => b.getAttribute('aria-label'))).toHaveLength(14);
        expect(tools.every((b) => !!b.getAttribute('aria-label'))).toBe(true);

        for (const tool of tools.filter((b) => !(b as HTMLButtonElement).disabled)) {
            act(() => tool.focus());
            expect((await screen.findByRole('tooltip')).textContent).toContain(
                tool.getAttribute('aria-label')
            );
            act(() => tool.blur());
        }
    });

    it('pressing a tool keeps the caret and the selection', () => {
        const editor = makeEditor();

        renderWithConfirm(<ScenarioToolbar editor={editor} />);

        const bold = screen.getByRole('button', { name: 'Жирний' });

        // false = default prevented, so the browser does not move focus
        expect(fireEvent.mouseDown(bold)).toBe(false);
        act(() => void fireEvent.click(bold));

        expect(editor.state.selection.from).toBe(1);
        expect(editor.state.selection.to).toBe(4);
        expect(editor.isActive('bold')).toBe(true);
        expect(bold.getAttribute('aria-pressed')).toBe('true');
    });
});

describe('callout select', () => {
    const open = () => {
        const editor = makeEditor();

        renderWithConfirm(<ScenarioToolbar editor={editor} />);

        const trigger = screen.getByRole('combobox');

        act(() => trigger.focus());
        fireEvent.keyDown(trigger, { key: 'Enter' });

        return { editor, trigger };
    };

    const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));

    it('gives the caret back to the cell after a keyboard pick', async () => {
        const { editor, trigger } = open();

        const option = screen.getAllByRole('option')[1];

        act(() => option.focus());
        fireEvent.keyDown(option, { key: 'Enter' });
        await settle();

        expect(editor.isActive('callout')).toBe(true);
        expect(document.activeElement).toBe(editor.view.dom);
        expect(document.activeElement).not.toBe(trigger);
    });

    it('returns to the trigger when closed without a pick', async () => {
        const { trigger } = open();

        fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
        await settle();

        expect(document.activeElement).toBe(trigger);
    });
});

describe('editor hotkeys', () => {
    it.each([
        ['MacIntel', { metaKey: true }],
        ['Win32', { ctrlKey: true }],
    ])('toggle secret with a Cyrillic layout on %s', (platform, mod) => {
        const spy = stubPlatform(platform);

        const editor = makeEditor();

        const chord = { key: 'Ч', code: 'KeyX', shiftKey: true, ...mod };

        press(editor, chord);
        expect(editor.isActive('secret')).toBe(true);
        press(editor, chord);
        expect(editor.isActive('secret')).toBe(false);
        spy.mockRestore();
    });

    it('toggle read aloud and say with Option characters on macOS', () => {
        const spy = stubPlatform('MacIntel');

        const editor = makeEditor();

        press(editor, { key: '®', code: 'KeyR', metaKey: true, altKey: true });
        expect(editor.isActive('readAloud')).toBe(true);
        press(editor, { key: '®', code: 'KeyR', metaKey: true, altKey: true });
        expect(editor.isActive('readAloud')).toBe(false);

        press(editor, { key: 'œ', code: 'KeyQ', metaKey: true, altKey: true });
        expect(editor.isActive('say')).toBe(true);
        press(editor, { key: 'œ', code: 'KeyQ', ctrlKey: true, altKey: true });
        expect(editor.isActive('say')).toBe(false);
        spy.mockRestore();
    });

    it('toggle read aloud with Ctrl+Alt on Windows with a Cyrillic layout', () => {
        const spy = stubPlatform('Win32');

        const editor = makeEditor();

        press(editor, { key: 'к', code: 'KeyR', ctrlKey: true, altKey: true });
        expect(editor.isActive('readAloud')).toBe(true);
        spy.mockRestore();
    });

    it('never reach the single-key desk and show shortcuts', () => {
        const editor = makeEditor();

        const seen: boolean[] = [];

        const listen = (e: KeyboardEvent) =>
            seen.push(e.defaultPrevented && shortcutBlocked(e));

        window.addEventListener('keydown', listen);
        press(editor, { key: 'x', code: 'KeyX', shiftKey: true, ctrlKey: true });
        window.removeEventListener('keydown', listen);

        expect(seen).toEqual([true]);
    });
});
