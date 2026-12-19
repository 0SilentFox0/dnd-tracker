// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SettlementLookSwitch } from '../SettlementLookSwitch';

import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

afterEach(cleanup);

describe('SettlementLookSwitch', () => {
    it('changes the look without an undo step and leaves the settlement reference alone', () => {
        const scene = emptyLocationScene({ w: 4096, h: 2926 }, 1);

        const updateScene = vi.fn();

        render(<SettlementLookSwitch api={{ scene, updateScene }} />);
        fireEvent.click(screen.getByRole('radio', { name: /painted|terrain\.location\.look\.painted/i }));

        expect(updateScene).toHaveBeenCalledWith({ stampLook: 'painted' }, { undoable: false });
        expect(Object.keys(updateScene.mock.calls[0][0])).toEqual(['stampLook']);
    });
});
