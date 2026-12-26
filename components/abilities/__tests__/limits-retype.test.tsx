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
import type { ClassColumn } from '@/systems/d20/types/classes';

afterEach(cleanup);

const columns: ClassColumn[] = [
    { key: 'ki', label: 'Ki', values: Array(20).fill('2'), pool: {} },
] as ClassColumn[];

function Harness({
    limits,
    classColumns,
}: {
    limits: Ability['limits'];
    classColumns?: ClassColumn[];
}) {
    const [ability, setAbility] = useState<Ability>({
        id: 'a',
        name: 'A',
        trigger: { event: 'action' },
        effects: [{ kind: 'note', text: 'x' }],
        limits,
    });

    return (
        <AbilityEditorProvider
            value={{ campaignId: 'c', errorsByPath: {}, classColumns }}
        >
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

const retype = (input: Element, text: string) => {
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.change(input, { target: { value: text } });
};

describe('LimitsSection: a number emptied to be typed again', () => {
    it('keeps the rest of a short-rest limit', () => {
        render(<Harness limits={{ perRest: { rest: 'short', uses: 2 } }} />);

        retype(
            document.getElementById('0.limits.perRest.uses') as Element,
            '3'
        );

        expect(stored()).toEqual({ perRest: { rest: 'short', uses: 3 } });
    });

    it('keeps the column of a class pool', () => {
        render(
            <Harness
                limits={{ pool: { key: 'ki', cost: 1 } }}
                classColumns={columns}
            />
        );

        retype(screen.getByLabelText('abilities.limits.poolCost'), '2');

        expect(stored()).toEqual({ pool: { key: 'ki', cost: 2 } });
    });
});
