// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AbilityMethodPicker } from '@/systems/d20/ui/stats/abilities/AbilityMethodPicker';

const model = (over: object = {}) => ({
    method: 'rolled' as const,
    setMethod: vi.fn(),
    setScore: vi.fn(),
    rolls: null,
    roll: vi.fn(),
    rollLocked: false,
    status: { valid: true },
    ...over,
});

const draftValues = {
    name: 'Hero',
    avatar: '',
    alignment: '',
    strength: 15,
    dexterity: 14,
    constitution: 13,
    intelligence: 12,
    wisdom: 10,
    charisma: 8,
} as never;

describe('AbilityMethodPicker', () => {
    afterEach(cleanup);

    it('rolled draft in edit mode (no rolls) renders with a full draft object as scores', () => {
        expect(() =>
            render(
                <AbilityMethodPicker
                    scores={draftValues}
                    model={model({ rollLocked: true })}
                />
            )
        ).not.toThrow();
    });

    it('rollLocked hides the reroll button', () => {
        render(
            <AbilityMethodPicker
                scores={draftValues}
                model={model({ rollLocked: true })}
            />
        );

        expect(screen.queryByText('characters.draft.scores.roll')).toBeNull();
    });

    it('unlocked rolled shows the roll button', () => {
        render(<AbilityMethodPicker scores={draftValues} model={model()} />);

        expect(screen.getByText('characters.draft.scores.roll')).toBeTruthy();
    });

    const aria = (key: string, ability: string) =>
        `characters.draft.scores.${key} ${JSON.stringify({ ability: `gameTerms.abilities.${ability}.label` })}`;

    it('point buy steps between 8 and 15 and tells what is spent', () => {
        const buy = model({
            method: 'pointBuy',
            status: { valid: false, spent: 29 },
        });

        const { container } = render(
            <AbilityMethodPicker scores={draftValues} model={buy} />
        );

        expect(
            screen.getByLabelText(aria('lessAria', 'charisma'))
        ).toBeDisabled();
        expect(
            screen.getByLabelText(aria('moreAria', 'strength'))
        ).toBeDisabled();

        fireEvent.click(screen.getByLabelText(aria('moreAria', 'dexterity')));
        fireEvent.click(screen.getByLabelText(aria('lessAria', 'wisdom')));

        expect(buy.setScore.mock.calls).toEqual([
            ['dexterity', 15],
            ['wisdom', 9],
        ]);
        expect(
            container.querySelector('[data-slot="method-status"] p')
        ).toHaveAttribute('data-invalid', 'true');
    });

    it('a rolling score shows the die, a settled one its field and modifier', () => {
        const { container } = render(
            <AbilityMethodPicker
                scores={draftValues}
                model={model()}
                reveal={{
                    rolling: true,
                    settled: new Set(['strength']),
                    display: { strength: 3, dexterity: 17 },
                }}
            />
        );

        const cards = [
            ...container.querySelectorAll('[data-slot="ability-card"]'),
        ];

        const mods = cards.map(
            (card) =>
                card.querySelector('[data-slot="ability-mod"]')?.textContent
        );

        expect(cards.map((card) => card.getAttribute('data-rolling'))).toEqual([
            'false',
            'true',
            'false',
            'false',
            'false',
            'false',
        ]);
        expect(cards[0]).toHaveAttribute('data-settled', 'true');
        expect(cards[1].querySelector('.hud-roll-display')).toHaveTextContent(
            '17'
        );
        expect(mods).toEqual(['+2', '', '+1', '+1', '+0', '-1']);
        expect(screen.getAllByRole('combobox')).toHaveLength(5);
    });

    it('without cells the rolled totals are listed from the highest', () => {
        render(
            <AbilityMethodPicker
                scores={draftValues}
                model={model()}
                showCells={false}
            />
        );

        expect(screen.getByText('15 · 14 · 13 · 12 · 10 · 8')).toBeTruthy();
    });
});
