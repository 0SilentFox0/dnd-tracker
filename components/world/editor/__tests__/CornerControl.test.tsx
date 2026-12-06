// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Hammer } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CornerControl } from '../CornerControl';

import { TooltipProvider } from '@/components/ui/tooltip';
import { ToolButton } from '@/components/world/nav/ToolButton';

afterEach(cleanup);

const setup = (open: boolean, onOpenChange = vi.fn()) =>
    render(
        <TooltipProvider>
            <CornerControl
                side="right"
                open={open}
                onOpenChange={onOpenChange}
                icon={Hammer}
                labels={{ show: 'show', hide: 'hide' }}
            >
                <ToolButton label="tool" Icon={Hammer} onClick={vi.fn()} />
            </CornerControl>
        </TooltipProvider>
    );

describe('CornerControl toggle', () => {
    it.each([true, false])(
        'has the same box as the icon buttons (open=%s)',
        (open) => {
            setup(open);

            const toggle = screen.getByRole('button', {
                name: open ? 'hide' : 'show',
            });

            expect(toggle.className).toContain('size-10');
            expect(toggle.className).toContain('items-center');
            expect(toggle.className).toContain('justify-center');

            if (open)
                expect(
                    screen.getByRole('button', { name: 'tool' }).className
                ).toContain('size-10');
        }
    );

    it('toggles and reflects aria-expanded', () => {
        const onOpenChange = vi.fn();

        setup(false, onOpenChange);
        fireEvent.click(screen.getByRole('button', { name: 'show' }));

        expect(onOpenChange).toHaveBeenCalledWith(true);
        expect(
            screen.getByRole('button', { name: 'show' }).getAttribute('aria-expanded')
        ).toBe('false');
    });
});
