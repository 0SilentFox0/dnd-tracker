// @vitest-environment happy-dom
import { cleanup, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

    it('leaves a joined call without a block to the floating dock', () => {
        call.status = 'connected';

        render(<WorldCallPill />);

        expect(screen.queryByRole('button')).toBeNull();
        expect(entry()).toBe(false);
    });
});
