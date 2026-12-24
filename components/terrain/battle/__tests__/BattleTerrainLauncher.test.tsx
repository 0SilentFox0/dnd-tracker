// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattleTerrainLauncher } from '../BattleTerrainLauncher';

import type { TerrainEntry } from '@/lib/hooks/battle-maps';

afterEach(cleanup);

const mount = (over: Partial<TerrainEntry> = {}) => {
    const open = vi.fn(async () => undefined);

    render(<BattleTerrainLauncher entry={{ owned: false, blocked: null, resized: false, open, ...over }} />);

    return open;
};

describe('BattleTerrainLauncher', () => {
    it('opens the painter', () => {
        const open = mount();

        fireEvent.click(screen.getByRole('button', { name: 'terrainEntry.open' }));

        expect(open).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['unsaved', 'terrainEntry.saveFirst'],
        ['tooLarge', /terrainEntry\.tooLarge/],
    ] as const)('says why it is off: %s', (blocked, text) => {
        mount({ blocked });

        expect(screen.getByRole('button', { name: 'terrainEntry.open' })).toBeDisabled();
        expect(screen.getByText(text)).toBeTruthy();
    });

    it('names a painted map as one to edit, and says when its size has changed', () => {
        mount({ owned: true, resized: true });

        expect(screen.getByRole('button', { name: 'terrainEntry.edit' })).toBeEnabled();
        expect(screen.getByText('terrainEntry.resized')).toBeTruthy();
    });
});
