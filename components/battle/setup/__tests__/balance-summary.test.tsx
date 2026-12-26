// @vitest-environment happy-dom
import {
    act,
    cleanup,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { BalanceSummary } from '@/components/battle/setup/balance/BalanceSummary';
import { useFairBalance } from '@/lib/hooks/battles/setup/balance/useFairBalance';
import { D20_MODEL } from '@/lib/utils/battle/balance/__tests__/d20-model';
import type {
    SetupBalanceParticipant,
    SetupBalanceStats,
} from '@/lib/utils/battle/balance/setup';

const stats: SetupBalanceStats = {
    characterStats: Object.fromEntries(
        ['h1', 'h2', 'h3', 'h4'].map((id) => [id, { dpr: 14, hp: 60 }])
    ),
    unitStats: {
        goblin: {
            dpr: 5,
            hp: 15,
            kpi: 0.33,
            name: 'Гоблін',
            level: 1,
            raceId: null,
        },
        orc: {
            dpr: 12,
            hp: 55,
            kpi: 0.22,
            name: 'Орк',
            level: 3,
            raceId: null,
        },
        ogre: {
            dpr: 20,
            hp: 110,
            kpi: 0.18,
            name: 'Огр',
            level: 4,
            raceId: null,
        },
    },
};

const heroes: SetupBalanceParticipant[] = ['h1', 'h2', 'h3', 'h4'].map(
    (id) => ({ id, type: 'character', side: 'ally' })
);

const enemies = (orc: number): SetupBalanceParticipant[] => [
    { id: 'orc', type: 'unit', side: 'enemy', quantity: orc },
];

afterEach(cleanup);

describe('BalanceSummary', () => {
    it('порожній склад: підказка додати учасників', () => {
        render(<BalanceSummary fair={null} />);

        expect(screen.getByText('battleSetup.balance.empty')).toBeTruthy();
    });

    it('зміна складу перераховує підсумки та підказки', () => {
        const { result, rerender } = renderHook(
            ({ list }) => useFairBalance(list, stats, null, D20_MODEL),
            { initialProps: { list: [...heroes, ...enemies(4)] } }
        );

        const view = render(<BalanceSummary fair={result.current} />);

        expect(screen.getByTestId('balance-verdict').textContent).toContain(
            'battleSetup.balance.even'
        );
        expect(screen.getByText('battleSetup.balance.heroPower')).toBeTruthy();

        act(() => rerender({ list: [...heroes, ...enemies(1)] }));
        view.rerender(<BalanceSummary fair={result.current} />);
        expect(screen.getByTestId('balance-verdict').textContent).toMatch(
            /^battleSetup\.balance\.hintWeak/
        );

        act(() => rerender({ list: [...heroes, ...enemies(12)] }));
        view.rerender(<BalanceSummary fair={result.current} />);
        expect(screen.getByTestId('balance-verdict').textContent).toMatch(
            /^battleSetup\.balance\.hintExcess/
        );
    });

    it('герої без ворогів: стан «порожньо»', () => {
        const { result } = renderHook(() =>
            useFairBalance(heroes, stats, null, D20_MODEL)
        );

        render(<BalanceSummary fair={result.current} />);

        expect(screen.getByText('battleSetup.balance.empty')).toBeTruthy();
    });

    it('NPC-вороги показані окремо й входять у силу ворогів', () => {
        const withNpc: SetupBalanceStats = {
            ...stats,
            characterStats: {
                ...stats.characterStats,
                npc: { dpr: 10, hp: 80 },
            },
        };

        const list: SetupBalanceParticipant[] = [
            ...heroes,
            { id: 'npc', type: 'character', side: 'enemy' },
            ...enemies(3),
        ];

        const { result } = renderHook(() =>
            useFairBalance(list, withNpc, null, D20_MODEL)
        );

        render(<BalanceSummary fair={result.current} />);

        expect(screen.getByTestId('fixed-enemy-power').textContent).toContain(
            'HP 80'
        );
        expect(
            Number(
                (screen.getByTestId('enemy-power').textContent ?? '').match(
                    /HP (\d+) →/
                )?.[1]
            )
        ).toBeGreaterThanOrEqual(80 + 3 * 55);
    });

    it('names hit points by the word of the system on every line', () => {
        const { result } = renderHook(() =>
            useFairBalance(
                [...heroes, ...enemies(3)],
                stats,
                null,
                D20_MODEL
            )
        );

        render(<BalanceSummary fair={result.current} hpWord="Wounds" />);

        const shown = screen.getByTestId('balance-summary').textContent ?? '';

        expect(shown).toContain('Wounds 240');
        expect(shown).not.toContain('HP ');
    });
});
