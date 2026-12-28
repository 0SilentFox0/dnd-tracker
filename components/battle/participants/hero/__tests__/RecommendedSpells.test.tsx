// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const requestSpellBook = vi.hoisted(() => vi.fn());

const turn = vi.hoisted(() => ({ isMyTurn: false }));

vi.mock('@/lib/hooks/battle', () => ({
    ...((fn) => ({
        useBattleSceneData: fn,
        useBattleSceneActions: fn,
        useBattleSceneStatus: fn,
        useBattleSceneIntents: fn,
    }))(() => ({ intents: { requestSpellBook }, turn })),
}));

import { RecommendedSpells } from '../RecommendedSpells';

import { render } from '@/lib/i18n/test/render-uk';
import type { BookSpell } from '@/types/content/spells';

enableRealIntl();

const book = (...s: object[]) => s as unknown as BookSpell[];

describe('RecommendedSpells', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('is disabled off-turn and fires the intent on-turn', () => {
        const spells = book({ id: 's1', name: 'Shield', level: 1 });

        turn.isMyTurn = false;

        const { rerender } = render(
            <RecommendedSpells spells={spells} level={1} />
        );

        expect(
            screen
                .getByRole('button', { name: 'Shield' })
                .getAttribute('aria-disabled') === 'true'
        ).toBe(true);

        turn.isMyTurn = true;

        rerender(<RecommendedSpells spells={spells} level={1} />);
        fireEvent.click(screen.getByRole('button', { name: 'Shield' }));

        expect(requestSpellBook).toHaveBeenCalledWith({
            level: 1,
            spellId: 's1',
        });
    });

    it('dims an unpayable spell and says why', async () => {
        turn.isMyTurn = true;

        render(
            <RecommendedSpells
                spells={book({ id: 's1', name: 'Shield', level: 1 })}
                level={1}
                affordable={() => false}
                notesOf={() => ({ reason: 'Бракує мани' })}
            />
        );

        const card = screen.getByRole('button', { name: 'Shield' });

        expect(card.getAttribute('aria-disabled')).toBe('true');

        fireEvent.click(card);
        expect(requestSpellBook).not.toHaveBeenCalled();

        fireEvent.focus(card);
        expect(
            (await screen.findAllByText('Бракує мани')).length
        ).toBeGreaterThan(0);
    });

    it('shows at most 4 spells of the level, native and stronger first', () => {
        turn.isMyTurn = true;

        const spells = book(
            {
                id: 'a',
                name: 'A manual',
                level: 1,
                executionMode: 'manual',
                dice: 9,
            },
            {
                id: 'b',
                name: 'B weak',
                level: 1,
                executionMode: 'native',
                dice: 1,
            },
            {
                id: 'c',
                name: 'C strong',
                level: 1,
                executionMode: 'native',
                dice: 3,
            },
            {
                id: 'd',
                name: 'D mid',
                level: 1,
                executionMode: 'native',
                dice: 2,
            },
            {
                id: 'f',
                name: 'F manual',
                level: 1,
                executionMode: 'manual',
                dice: 5,
            },
            {
                id: 'g',
                name: 'G manual',
                level: 1,
                executionMode: 'manual',
                dice: 1,
            },
            {
                id: 'e',
                name: 'E other level',
                level: 2,
                executionMode: 'native',
                dice: 9,
            }
        );

        render(<RecommendedSpells spells={spells} level={1} />);

        expect(screen
                .getAllByRole('button')
                .map((b) => b.querySelector('.hud-spell-name')?.textContent)).toEqual(
            ['C strong', 'D mid', 'B weak', 'A manual']
        );
    });

    it('without slots recommends the best spells of any level', () => {
        turn.isMyTurn = true;

        const spells = book(
            {
                id: 'a',
                name: 'Low',
                level: 0,
                executionMode: 'native',
                dice: 1,
            },
            {
                id: 'e',
                name: 'High',
                level: 2,
                executionMode: 'native',
                dice: 9,
            }
        );

        render(<RecommendedSpells spells={spells} level={null} />);

        expect(screen
                .getAllByRole('button')
                .map((b) => b.querySelector('.hud-spell-name')?.textContent)).toEqual(
            ['High', 'Low']
        );

        fireEvent.click(screen.getByRole('button', { name: 'High' }));

        expect(requestSpellBook).toHaveBeenCalledWith({
            level: 2,
            spellId: 'e',
        });
    });
});
