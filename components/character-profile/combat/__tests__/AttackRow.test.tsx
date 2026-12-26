// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../ProfileContext', () => ({
    useProfile: () => ({ campaignId: 'c1', sheet: { system: 'wfrp' } }),
}));
vi.mock('../../sheet/SheetRollProvider', () => ({
    useSheetRoll: () => ({ onRoll: vi.fn(), canRoll: false }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useCampaignSystem: () => ({ def: {} }),
}));

import { AttackRow } from '../AttackRow';

import type { SheetAttack } from '@/types/characters/sheet';

afterEach(cleanup);

const attack = {
    id: 'a1',
    name: 'Sword',
    toHit: { total: 0, lines: [] },
    avgDamage: { total: 5, lines: [{ label: 'x', value: 5 }] },
} as unknown as SheetAttack;

const button = (name: string) =>
    screen.getByText(`characterProfile.combat.${name}`)
        .closest('button') as HTMLButtonElement;

describe('AttackRow', () => {
    it('opens no panel over an empty list of lines', () => {
        render(<AttackRow attack={attack} index={0} />);

        fireEvent.click(button('hitShort'));

        expect(
            screen.queryByText('characterProfile.combat.toHit')
        ).toBeNull();
        expect(button('hitShort').getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(button('damage'));

        expect(
            screen.getByText('characterProfile.combat.avgDamage')
        ).toBeTruthy();
    });
});
