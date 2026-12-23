// @vitest-environment happy-dom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Tags } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';

import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { SideSheet } from '@/components/ui/side-sheet';
import { openerOrBar } from '@/lib/utils/scenario/sheet-focus';

afterEach(cleanup);

const noop = () => {};

function Bar() {
    const [open, setOpen] = useState(false);

    const [book, setBook] = useState<HTMLElement | null>(null);

    return (
        <div ref={setBook}>
            <ActionsMenu
                label="more"
                triggerClassName="sb-bar-more"
                actions={[
                    {
                        label: 'entities',
                        icon: Tags,
                        onSelect: () => setOpen(true),
                        takesFocus: true,
                    },
                    { label: 'other', icon: Tags, onSelect: noop },
                ]}
            />
            <SideSheet
                workbench
                open={open}
                onOpenChange={setOpen}
                title="sheet"
                closeLabel="close"
                returnFocus={openerOrBar(book)}
            />
        </div>
    );
}

// Radix returns focus in a timeout after unmounting
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));

describe('sheet opened from the More menu', () => {
    it('takes the focus and gives it back to the menu button', async () => {
        render(<Bar />);

        const trigger = screen.getByRole('button', { name: 'more' });

        trigger.focus();
        fireEvent.keyDown(trigger, { key: 'Enter' });
        await settle();

        const item = screen.getByRole('menuitem', { name: 'entities' });

        item.focus();
        fireEvent.click(item);
        await settle();

        const sheet = screen.getByRole('dialog');

        expect(sheet.contains(document.activeElement)).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'close' }));
        await settle();

        expect(document.activeElement).toBe(trigger);
    });
});
