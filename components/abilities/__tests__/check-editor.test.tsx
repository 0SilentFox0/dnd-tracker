// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EffectCard } from '../flow/EffectCard';

import type { Effect } from '@/lib/utils/abilities/schema';

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignScales: () => [],
}));

vi.mock('@/lib/hooks/abilities/useAbilityComposition', () => ({
    useAbilityComposition: () => ({
        offers: () => true,
        offersKind: () => true,
        offersField: () => true,
        narrowed: (f: unknown) => f,
        kinds: () => [
            'heal',
            'extraTurn',
            'summon',
            'check',
            'when',
            'randomOf',
        ],
        changeKind: (e: unknown) => e,
    }),
}));
vi.mock('@/lib/hooks/spells', () => ({
    useSpellGroups: () => ({ data: [] }),
}));

let latest: { success: unknown[]; failure?: unknown[] };

const record = (effect: Effect) => {
    latest = effect as unknown as typeof latest;
};

function Harness() {
    const [effect, setEffect] = useState({
        kind: 'check',
        dice: '1d20',
        atLeast: 15,
        success: [],
    } as unknown as Effect);

    return (
        <EffectCard
            effect={effect}
            trigger={{ event: 'turnStart', whose: 'own' } as never}
            path="0.effects.0"
            actions={{
                onChange: (next) => {
                    record(next);
                    setEffect(next);
                },
            }}
        />
    );
}

afterEach(cleanup);

describe('CheckEditor', () => {
    it('adds effects to both branches', () => {
        render(<Harness />);

        fireEvent.click(screen.getByText('abilities.effect.addSuccess'));
        fireEvent.click(screen.getByText('abilities.effect.addFailure'));

        expect(latest.success).toHaveLength(1);
        expect(latest.failure).toHaveLength(1);
    });

    it('drops an emptied failure branch', () => {
        render(<Harness />);

        fireEvent.click(screen.getByText('abilities.effect.addFailure'));
        fireEvent.click(
            screen.getAllByLabelText('abilities.effect.delete')[1]!
        );

        expect(latest.failure).toBeUndefined();
    });

    it('offers no summon, check or branching kinds inside a branch', () => {
        render(<Harness />);

        fireEvent.click(screen.getByText('abilities.effect.addSuccess'));

        const inner = screen.getAllByRole('combobox', {
            name: 'abilities.effect.kind',
        })[1]!;

        fireEvent.keyDown(inner, { key: 'ArrowDown' });

        const names = screen
            .getAllByRole('option')
            .map((o) => o.textContent ?? '');

        expect(names.join()).toContain('effects.extraTurn');
        for (const kind of ['summon', 'check', 'when', 'randomOf'])
            expect(names.join()).not.toContain(`effects.${kind}.`);
    });
});
