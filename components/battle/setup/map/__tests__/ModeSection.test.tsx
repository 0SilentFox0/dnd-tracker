// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ModeSection } from '../sections/ModeSection';

import type { BattleMapEditor } from '@/lib/hooks/battles';

vi.mock('@/components/battle/modes', () => ({
    MAP_MODE_UI: {
        maze: {
            SetupToggle: () => <p>toggle</p>,
            SetupPanel: () => <p>setup-panel</p>,
            hidesTerrain: true,
        },
    },
}));

afterEach(cleanup);

const editor = (mode: string | null) =>
    ({
        state: { mode, map: {}, modeSupported: () => true },
        actions: { setMode: vi.fn(), replaceMap: vi.fn() },
    }) as unknown as BattleMapEditor;

describe('ModeSection', () => {
    it('shows the setup panel only while the mode is active', () => {
        const { rerender } = render(<ModeSection editor={editor(null)} />);

        expect(screen.queryByText('setup-panel')).toBeNull();

        rerender(<ModeSection editor={editor('maze')} />);

        expect(screen.getByText('setup-panel')).toBeTruthy();
    });
});
