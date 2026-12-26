// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UnitCard } from '../UnitCard';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { UNIT_DRAG_TYPE } from '@/lib/utils/units/drag';
import type { Unit } from '@/types/content/units';

afterEach(cleanup);

const unit = (over: Partial<Unit> = {}): Unit => ({
    id: 'u1',
    campaignId: 'c1',
    name: 'Goblin',
    raceId: 'r1',
    level: 2,
    strength: 8,
    dexterity: 14,
    constitution: 10,
    intelligence: 10,
    wisdom: 8,
    charisma: 8,
    armorClass: 13,
    initiative: 2,
    speed: 30,
    gridSize: 1,
    maxHp: 7,
    proficiencyBonus: 2,
    minTargets: 1,
    maxTargets: 1,
    attacks: [
        { name: 'Scimitar', type: 'melee', attackBonus: 4, damageType: 'slashing', damageDice: '1d6' },
    ],
    immunities: [],
    knownSpells: [],
    avatar: null,
    cr: 0.25,
    xp: 50,
    ...over,
});

const ui = (u: Unit, onDelete = vi.fn()) =>
    renderWithConfirm(
        <UnitCard
            unit={u}
            campaignId="c1"
            system={ruleSystemOf(DEFAULT_RULES)}
            actions={{ onDelete }}
        />
    );

describe('UnitCard', () => {
    it('keeps a fixed-ratio portrait frame instead of stretching to the text', () => {
        const { container } = ui(unit());

        const frame = container.querySelector('.aspect-\\[3\\/4\\]');

        expect(frame).toBeTruthy();
        expect(frame?.className).not.toContain('self-stretch');
    });

    it('shows the hit total of the battle: stored extra + ability + proficiency', () => {
        ui(unit());

        expect(screen.getAllByText(/^\+5( ·.*)?$/).length).toBeGreaterThan(0);
        expect(screen.queryByText(/^\+4( ·.*)?$/)).toBeNull();
    });

    it('renders name and HP/AC badges with accessible names', () => {
        ui(unit());
        expect(screen.getByText('Goblin')).toBeTruthy();
        expect(screen.getByLabelText(/stats\.hp/).textContent).toContain('7');
        expect(screen.getByLabelText(/stats\.ac/).textContent).toContain('13');
    });

    it('keeps the 5e statblock: six abilities with modifiers, AC, initiative, speed', () => {
        ui(unit());

        const labels = screen
            .getAllByRole('img')
            .map((el) => el.getAttribute('aria-label'))
            .filter((label) => label?.startsWith('gameTerms.abilities'));

        expect(labels).toEqual([
            'gameTerms.abilities.strength.label -1 (8)',
            'gameTerms.abilities.dexterity.label +2 (14)',
            'gameTerms.abilities.constitution.label +0 (10)',
            'gameTerms.abilities.intelligence.label +0 (10)',
            'gameTerms.abilities.wisdom.label -1 (8)',
            'gameTerms.abilities.charisma.label -1 (8)',
        ]);
        expect(
            screen.getByText(/stats\.initiative/).previousElementSibling
        ).toHaveTextContent('+2');
        expect(
            screen.getByText(/stats\.speed/).previousElementSibling
        ).toHaveTextContent('30');
    });

    it('shows the unit level', () => {
        ui(unit({ level: 5 }));
        expect(screen.getByText(/card\.level/)).toBeTruthy();
    });

    it('shows immunities, multiattack and legendary actions as facts', () => {
        ui(unit({ immunities: ['poison'], multiattack: 2, legendaryActions: 3 }));
        expect(screen.getByText(/card\.facts\.immunities/)).toBeTruthy();
        expect(screen.getByText(/card\.facts\.multiattack/)).toBeTruthy();
        expect(screen.getByText(/card\.facts\.legendary/)).toBeTruthy();
    });

    it('omits the facts line when there is nothing to show', () => {
        ui(unit());
        expect(screen.queryByText(/card\.facts/)).toBeNull();
    });

    it('fits four-digit HP', () => {
        ui(unit({ maxHp: 1230 }));
        expect(screen.getByLabelText(/stats\.hp/).textContent).toContain('1230');
    });

    it('omits the CR item when cr is null', () => {
        ui(unit({ cr: null }));
        expect(screen.queryByText(/stats\.cr/)).toBeNull();
    });

    it('labels the portrait CR badge and drops it without cr', () => {
        ui(unit({ cr: 0.25 }));
        expect(screen.getByLabelText(/stats\.cr 1\/4/)).toBeTruthy();
        cleanup();
        ui(unit({ cr: null }));
        expect(screen.queryByLabelText(/stats\.cr/)).toBeNull();
    });

    it('falls back to initials without an avatar', () => {
        ui(unit({ avatar: null }));
        expect(screen.getByText('G')).toBeTruthy();
    });

    it('hides the actions section without attacks', () => {
        ui(unit({ attacks: [] }));
        expect(screen.queryByText(/sections\.actions/)).toBeNull();
    });

    it('lists attacks when present', () => {
        ui(unit());
        expect(screen.getByText(/sections\.actions/)).toBeTruthy();
        expect(screen.getByText(/Scimitar/)).toBeTruthy();
    });

    it('sets the unit drag payload', () => {
        ui(unit());

        const setData = vi.fn();

        fireEvent.dragStart(screen.getByTestId('unit-card-drag'), {
            dataTransfer: { setData, effectAllowed: '' },
        });
        expect(setData).toHaveBeenCalledWith(UNIT_DRAG_TYPE, expect.stringContaining('"unitId":"u1"'));
    });

    it('confirms before deleting through the menu', async () => {
        const onDelete = vi.fn();

        ui(unit(), onDelete);
        fireEvent.keyDown(screen.getByRole('button', { name: /actions\.menu/ }), {
            key: 'Enter',
        });
        fireEvent.click(await screen.findByRole('menuitem', { name: /actions\.delete/ }));
        fireEvent.click(await screen.findByRole('button', { name: /delete/i }));
        await waitFor(() => expect(onDelete).toHaveBeenCalledWith('u1'));
    });
});
