// @vitest-environment happy-dom
import { cleanup, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HudSlotContext } from '@/components/common/hud-grid/hud-slot-context';
import { render } from '@/components/ui/__tests__/uk-intl';
import { WorldCallBlock, WorldCallPill } from '@/components/world/hud/WorldCallBlock';
import { useHasCallEntryPoint } from '@/lib/hooks/call/use-call-entry-point';

const call = vi.hoisted(() => ({ status: 'idle' }));

vi.mock('@/lib/hooks/call', async () => ({
    ...(await vi.importActual<object>('@/lib/hooks/call/use-call-entry-point')),
    useCall: () => ({
        status: call.status,
        availability: { configured: true, voice: true },
        join: vi.fn(),
    }),
    useCallSession: () => ({ campaignId: 'c1', isDM: false }),
    useCallDockSlot: () => () => {},
}));
vi.mock('@/lib/hooks/sessions', () => ({
    useActiveSession: () => ({ data: { session: { id: 's1' } } }),
}));

afterEach(() => {
    cleanup();
    call.status = 'idle';
});

const entry = () => renderHook(() => useHasCallEntryPoint()).result.current;

describe('the call over a world grid', () => {
    it.each([WorldCallPill, WorldCallBlock])(
        'draws the join pill itself, so nothing floats',
        (Block) => {
            render(<Block />);

            expect(screen.getByRole('button')).toBeTruthy();
            expect(entry()).toBe(true);
        }
    );

    it.each([
        [286, ''],
        [416, 'call.join'],
    ])('words the pill only in a wide path slot, %ipx', (w, text) => {
        render(
            <HudSlotContext
                value={{ side: 'top', flow: 'row', px: { w, h: 36 } }}
            >
                <WorldCallPill />
            </HudSlotContext>
        );

        const pill = screen.getByRole('button', {
            name: 'call.join',
        });

        expect(pill.textContent).toBe(text);
    });

    it('leaves a joined call without a block to the floating dock', () => {
        call.status = 'connected';

        render(<WorldCallPill />);

        expect(screen.queryByRole('button')).toBeNull();
        expect(entry()).toBe(false);
    });
});
