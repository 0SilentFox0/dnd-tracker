// @vitest-environment happy-dom
import { act } from 'react';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TurnMapControls } from '@/components/battle/turn/TurnMapControls';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';

const MAP = {
    ...testMap(),
    sensors: {
        eye: {
            casterId: 'me',
            spellId: 'eye',
            spellName: 'Arcane Eye',
            kind: 'sight' as const,
            anchor: { cell: { x: 2, y: 2 } },
            radius: 6,
            untilRound: 9,
            eye: true as const,
            move: { feet: 30, by: 'action' as const },
        },
    },
};

describe('the DM correction of a zone or an eye', () => {
    afterEach(cleanup);

    it('is not offered to a player', () => {
        const { wrapper, me } = fakeScene({ map: MAP });

        render(<TurnMapControls hero={me} acting />, { wrapper });

        expect(screen.queryByRole('button')).toBeNull();
    });

    it('asks the server for a free move', async () => {
        const { wrapper, me, value, sensorMove } = fakeScene({
            map: MAP,
            isDM: true,
        });

        render(<TurnMapControls hero={me} acting />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: /Arcane Eye/ }));

        const setMapAim = value.intents.setMapAim as unknown as ReturnType<
            typeof vi.fn
        >;

        act(() => setMapAim.mock.calls.at(-1)?.[0].onAim({ x: 5, y: 2 }));

        await waitFor(() =>
            expect(sensorMove).toHaveBeenCalledWith({
                sensorId: 'eye',
                to: { x: 5, y: 2 },
                free: true,
            })
        );
    });
});
