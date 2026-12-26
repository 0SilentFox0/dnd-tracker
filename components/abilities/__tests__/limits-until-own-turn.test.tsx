// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));

import { AbilityEditorProvider } from '../editor/editor-context';
import { LimitsSection } from '../sections/LimitsSection';

import type { Ability } from '@/lib/utils/abilities/schema';

afterEach(cleanup);

const FLAG = 'abilities.limits.untilOwnTurn';

function Harness({ limits }: { limits: Ability['limits'] }) {
    const [ability, setAbility] = useState<Ability>({
        id: 'a',
        name: 'A',
        trigger: { event: 'action' },
        effects: [{ kind: 'note', text: 'x' }],
        limits,
    });

    return (
        <AbilityEditorProvider value={{ campaignId: 'c', errorsByPath: {} }}>
            <LimitsSection
                ability={ability}
                path="0"
                state={{ open: true, onToggle: vi.fn(), summary: null }}
                onChange={setAbility}
            />
            <output data-testid="v">{JSON.stringify(ability.limits)}</output>
        </AbilityEditorProvider>
    );
}

const stored = () => JSON.parse(screen.getByTestId('v').textContent || 'null');

describe('LimitsSection: a limit held until the own turn', () => {
    it('shows the stored flag and lets it be taken off', () => {
        render(<Harness limits={{ perTurn: 1, untilOwnTurn: true }} />);

        const box = screen.getByLabelText(FLAG);

        expect(box.getAttribute('aria-checked')).toBe('true');

        fireEvent.click(box);

        expect(stored()).toEqual({ perTurn: 1 });
    });

    it('is offered only together with a per-turn limit', () => {
        render(<Harness limits={{ perBattle: 1 }} />);

        expect(screen.queryByLabelText(FLAG)).toBeNull();
    });

    it('leaves with the per-turn limit it belongs to', () => {
        render(<Harness limits={{ perTurn: 1, untilOwnTurn: true }} />);

        fireEvent.change(
            document.getElementById('0.limits.perTurn') as Element,
            { target: { value: '' } }
        );

        expect(stored()).toBeNull();
    });
});
