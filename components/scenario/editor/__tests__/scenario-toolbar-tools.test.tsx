// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioToolbar } from '@/components/scenario/editor/chrome/ScenarioToolbar';
import { buildExtensions } from '@/components/scenario/editor/rich-text/extensions';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

let editor: Editor | null = null;

const mount = (content = '<p>flame</p>', onAcquaintance?: () => void) => {
    const e = new Editor({
        element: document.body.appendChild(document.createElement('div')),
        extensions: buildExtensions(async () => []),
        content,
    });

    editor = e;
    act(() => void e.commands.setTextSelection({ from: 1, to: 6 }));
    renderWithConfirm(
        <ScenarioToolbar editor={e} onAcquaintance={onAcquaintance} />
    );

    return e;
};

afterEach(() => {
    cleanup();
    editor?.destroy();
    editor = null;
    document.body.innerHTML = '';
});

const tool = (name: string) =>
    screen.getByRole<HTMLButtonElement>('button', {
        name: `scenario.toolbar.${name}`,
    });

const press = (name: string) => act(() => void fireEvent.click(tool(name)));

describe('ScenarioToolbar tools', () => {
    it.each([
        ['bold', 'bold'],
        ['italic', 'italic'],
        ['secret', 'secret'],
        ['subheading', 'heading'],
        ['list', 'bulletList'],
        ['readAloud', 'readAloud'],
        ['say', 'say'],
    ])('%s turns its mark or block on and off', (name, node) => {
        const e = mount();

        press(name);
        expect(e.isActive(node)).toBe(true);
        expect(tool(name).getAttribute('aria-pressed')).toBe('true');

        press(name);
        expect(e.isActive(node)).toBe(false);
        expect(tool(name).getAttribute('aria-pressed')).toBe('false');
    });

    it.each([
        ['greenToken', '"color":"green"'],
        ['redToken', '"color":"red"'],
        ['table', '"type":"tableRow"'],
        ['mention', '"text":"@"'],
    ])('%s inserts its piece in place of the selection', (name, piece) => {
        const e = mount();

        press(name);

        expect(JSON.stringify(e.getJSON())).toContain(piece);
    });

    it('undo and redo follow the history', () => {
        const e = mount();

        expect(tool('undo').disabled).toBe(true);

        press('bold');
        press('undo');
        expect(e.isActive('bold')).toBe(false);
        expect(tool('undo').disabled).toBe(true);

        press('redo');
        expect(e.isActive('bold')).toBe(true);
        expect(tool('redo').disabled).toBe(true);
    });

    it('the callout title is edited only inside a callout', () => {
        const e = mount();

        expect(screen.queryByRole('textbox', { name: /calloutTitle/ })).toBeNull();

        act(() =>
            void e.commands.toggleWrap('callout', { kind: 'event', tag: 'Tag' })
        );
        fireEvent.change(screen.getByRole('textbox', { name: /calloutTitle/ }), {
            target: { value: 'Storm' },
        });

        expect(e.getAttributes('callout')).toMatchObject({
            kind: 'event',
            tag: 'Storm',
        });
    });

    it('acquaintance needs a handler', () => {
        const onAcquaintance = vi.fn();

        mount('<p>flame</p>', onAcquaintance);
        press('acquaintance');
        expect(onAcquaintance).toHaveBeenCalledOnce();

        cleanup();
        mount();
        expect(tool('acquaintance').disabled).toBe(true);
    });
});
