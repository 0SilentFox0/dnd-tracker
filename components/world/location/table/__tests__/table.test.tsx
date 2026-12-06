// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocationRichText } from '../../LocationRichText';
import { LocationTable } from '../location-table';
import { TableInsertPicker } from '../TableInsertPicker';
import { replaceTableNode } from '../write-back';

import { RichTextEditor } from '@/components/scenario/editor/rich-text/RichTextEditor';
import type { RichDoc, RichNode } from '@/types/scenario';

afterEach(cleanup);

const cell = (text: string): RichNode => ({
    type: 'tableCell',
    content: [
        { type: 'paragraph', content: [{ type: 'text', text }] },
    ],
});

const row = (...cells: string[]): RichNode => ({
    type: 'tableRow',
    content: cells.map(cell),
});

const tableDoc: RichDoc = {
    type: 'doc',
    content: [{ type: 'table', content: [row('a', 'b'), row('c', 'd')] }],
};

const mentions = { search: async () => [], autoIndex: null };

async function mountEditor(onChange = vi.fn()) {
    let editor: Editor | null = null;

    render(
        <RichTextEditor
            doc={tableDoc}
            label="lore"
            mentions={mentions}
            tableNode={LocationTable}
            onChange={onChange}
            onReady={(e) => {
                editor = e;
            }}
        />
    );

    await waitFor(() => expect(editor).not.toBeNull());

    return editor as unknown as Editor;
}

const rowCount = (e: Editor) => e.state.doc.firstChild?.childCount;

describe('TableInsertPicker', () => {
    it('inserts the hovered size with the header checkbox state', () => {
        const onInsert = vi.fn();

        render(<TableInsertPicker disabled={false} onInsert={onInsert} />);

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.title' })
        );

        const cells = screen
            .getAllByRole('button')
            .filter((b) => /^\d × \d$/.test(b.getAttribute('aria-label') ?? ''));

        expect(cells).toHaveLength(30);

        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(cells[12]);

        expect(onInsert).toHaveBeenCalledWith({
            rows: 3,
            cols: 1,
            header: false,
        });
    });
});

describe('table toolbar', () => {
    it('is anchored to the edited table and runs table commands', async () => {
        const e = await mountEditor();

        const bar = () =>
            document.querySelector(
                '[data-slot="location-table-bar"]'
            ) as HTMLElement;

        // out of flow, so showing it never moves the content; hidden from AT and pointer while closed
        expect(bar().className).toContain('absolute');
        expect(bar().getAttribute('data-state')).toBe('closed');
        expect(bar().getAttribute('aria-hidden')).toBe('true');
        expect(screen.queryByRole('toolbar')).toBeNull();

        act(() => {
            e.commands.setTextSelection(1);
        });

        // position 1 is the table start, the caret goes into the first cell below
        act(() => {
            e.commands.focus('start');
        });

        await waitFor(() => expect(e.isActive('table')).toBe(true));
        await waitFor(() =>
            expect(
                screen.getByRole('toolbar', { name: 'worldLocation.table.title' })
            ).toBeTruthy()
        );
        expect(bar().getAttribute('data-state')).toBe('open');
        expect(bar().querySelector('[role="toolbar"]')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.rowAfter' })
        );
        expect(rowCount(e)).toBe(3);

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.columnBefore' })
        );
        expect(e.state.doc.firstChild?.firstChild?.childCount).toBe(3);

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.deleteRow' })
        );
        expect(rowCount(e)).toBe(2);

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.header' })
        );
        expect(e.state.doc.firstChild?.firstChild?.firstChild?.type.name).toBe(
            'tableHeader'
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.deleteTable' })
        );
        expect(e.state.doc.firstChild?.type.name).not.toBe('table');
    });
});

describe('table expand modal', () => {
    it('keeps a horizontally scrolling wrapper without scaling', async () => {
        await mountEditor();

        const wrapper = document.querySelector('.loc-table-scroll');

        expect(wrapper).not.toBeNull();
        expect(wrapper?.querySelector('table')).not.toBeNull();
        expect(document.querySelector('[style*="scale"]')).toBeNull();
        expect(document.querySelector('[style*="transform"]')).toBeNull();
    });

    it('opens the editable table in a dialog and writes edits back', async () => {
        const e = await mountEditor();

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.expand' })
        );

        const dialog = await screen.findByRole('dialog');

        expect(dialog.querySelector('.loc-table-scroll table')).not.toBeNull();

        const box = dialog.querySelector('[contenteditable="true"]');

        expect(box).not.toBeNull();

        fireEvent.click(
            screen.getAllByRole('button', { name: 'worldLocation.table.rowAfter' })[0]
        );

        await waitFor(() => expect(rowCount(e)).toBe(3));
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('flushes a pending write-back when the dialog closes', async () => {
        const e = await mountEditor();

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.expand' })
        );
        await screen.findByRole('dialog');

        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'worldLocation.table.rowAfter',
            })[0]
        );

        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(rowCount(e)).toBe(3);
    });

    it('closes the dialog', async () => {
        await mountEditor();
        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.expand' })
        );
        await screen.findByRole('dialog');

        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
});

describe('replaceTableNode', () => {
    it('swaps the table node in place', async () => {
        const e = await mountEditor();

        const next = {
            type: 'table',
            content: [row('x', 'y'), row('z', 'w'), row('q', 'r')],
        };

        expect(replaceTableNode(e, 0, next)).toBe(true);
        expect(rowCount(e)).toBe(3);
        expect(replaceTableNode(e, 3, next)).toBe(false);
    });
});

describe('read-only table', () => {
    it('wraps in a scroll container and expands read-only', async () => {
        render(<LocationRichText doc={tableDoc} campaignId="c1" />);

        expect(
            document.querySelector('.loc-table-scroll table td')?.textContent
        ).toBe('a');

        fireEvent.click(
            screen.getByRole('button', { name: 'worldLocation.table.expand' })
        );

        const dialog = await screen.findByRole('dialog');

        expect(dialog.querySelector('table')).not.toBeNull();
        expect(dialog.querySelector('[contenteditable="true"]')).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'worldLocation.table.rowAfter' })
        ).toBeNull();
    });
});
