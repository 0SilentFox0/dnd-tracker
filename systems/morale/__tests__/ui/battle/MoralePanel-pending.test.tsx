// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { MoralePanel } from '@/systems/morale/ui/battle/MoralePanel';

const gate = { resolve: vi.fn(), skipTurn: vi.fn() };

describe('MoralePanel while the check is on its way', () => {
    afterEach(cleanup);

    it('disables every die and the auto roll, then enables them again', () => {
        const scene = fakeScene({ morale: 2 });

        const { system } = scene.value.actions;

        const panel = <MoralePanel hero={scene.me} gate={gate} />;

        const { rerender } = render(panel, { wrapper: scene.wrapper });

        const buttons = screen.getAllByRole('button');

        expect(buttons).toHaveLength(11);
        buttons.forEach((b) => expect(b).toBeEnabled());

        Object.assign(system, {
            isPending: true,
            variables: { action: 'morale-check', body: {} },
        });
        rerender(<MoralePanel hero={scene.me} gate={gate} />);

        buttons.forEach((b) => {
            expect(b).toBeDisabled();
            fireEvent.click(b);
        });
        expect(scene.moraleCheck).not.toHaveBeenCalled();

        Object.assign(system, { isPending: false });
        rerender(<MoralePanel hero={scene.me} gate={gate} />);
        buttons.forEach((b) => expect(b).toBeEnabled());
    });
});
