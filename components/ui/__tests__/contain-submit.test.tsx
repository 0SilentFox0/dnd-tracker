// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mockMatchMedia } from './match-media';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { SideSheet } from '@/components/ui/side-sheet';

const responsive = (children: ReactNode) => (
    <ResponsiveDialog open onOpenChange={vi.fn()} title="T">
        {children}
    </ResponsiveDialog>
);

const LAYERS: [string, boolean, (children: ReactNode) => ReactNode][] = [
    [
        'Dialog',
        false,
        (children) => (
            <Dialog open>
                <DialogContent aria-describedby={undefined}>
                    <DialogTitle>T</DialogTitle>
                    {children}
                </DialogContent>
            </Dialog>
        ),
    ],
    ['ResponsiveDialog, desktop', false, responsive],
    ['ResponsiveDialog, phone', true, responsive],
    [
        'SideSheet',
        false,
        (children) => (
            <SideSheet open onOpenChange={vi.fn()} title="T">
                {children}
            </SideSheet>
        ),
    ],
    [
        'Popover',
        false,
        (children) => (
            <Popover open>
                <PopoverTrigger type="button">T</PopoverTrigger>
                <PopoverContent>{children}</PopoverContent>
            </Popover>
        ),
    ],
];

describe('a form in a portal inside another form', () => {
    afterEach(cleanup);

    it.each(LAYERS)(
        '%s: its submit does not reach the outer form',
        (_, phone, layer) => {
            mockMatchMedia(phone);

            const outer = vi.fn((e: React.FormEvent) => e.preventDefault());

            const inner = vi.fn((e: React.FormEvent) => e.preventDefault());

            render(
                <form onSubmit={outer}>
                    {layer(
                        <form onSubmit={inner}>
                            <input aria-label="field" />
                        </form>
                    )}
                </form>
            );

            fireEvent.submit(
                screen.getByLabelText('field').closest('form') as HTMLElement
            );

            expect(inner).toHaveBeenCalledTimes(1);
            expect(outer).not.toHaveBeenCalled();
        }
    );
});
