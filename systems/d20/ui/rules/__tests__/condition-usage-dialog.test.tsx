// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConditionUsageDialog } from '../ConditionUsageDialog';

import '@/components/ui/__tests__/match-media';
import type { ConditionUsage } from '@/types/campaign/campaigns';

const empty: ConditionUsage = {
    battles: [],
    spells: [],
    units: [],
    skills: [],
    artifacts: [],
    artifactSets: [],
    classes: [],
    backgrounds: [],
    races: [],
    feats: [],
    statusEffects: [],
};

const renderDialog = (usage: ConditionUsage | null, onClose = vi.fn()) => {
    render(
        <ConditionUsageDialog
            usage={usage}
            target="Pacified"
            base="/campaigns/c1"
            onClose={onClose}
        />
    );

    return onClose;
};

afterEach(cleanup);

describe('ConditionUsageDialog', () => {
    it('renders nothing while there is no usage', () => {
        renderDialog(null);

        expect(screen.queryByTestId('condition-usage')).toBeNull();
    });

    it('titles the dialog with the target condition', () => {
        renderDialog(empty);

        expect(
            screen.getByText(
                'rules.customConditions.usageTitle {"name":"Pacified"}'
            )
        ).toBeTruthy();
    });

    it('shows only the sections that have entries', () => {
        renderDialog({ ...empty, spells: [{ id: 's1', name: 'Pacify' }] });

        const usage = screen.getByTestId('condition-usage');

        expect(within(usage).getAllByRole('heading')).toHaveLength(1);
        expect(
            within(usage).getByText('rules.customConditions.usageSpells')
        ).toBeTruthy();
    });

    it('lists battles with status label and participants', () => {
        renderDialog({
            ...empty,
            battles: [
                {
                    id: 'b1',
                    name: 'Ambush',
                    status: 'active',
                    participants: ['Orc', 'Elf'],
                },
                {
                    id: 'b2',
                    name: 'Siege',
                    status: 'prepared',
                    participants: ['Imp'],
                },
            ],
        });

        const [first, second] = screen.getAllByRole('listitem');

        expect(first.textContent).toContain('Ambush');
        expect(first.textContent).toContain(
            'rules.customConditions.statusActive'
        );
        expect(first.textContent).toContain('Orc, Elf');
        expect(second.textContent).toContain(
            'rules.customConditions.statusPrepared'
        );
        expect(within(second).getByRole('link').getAttribute('href')).toBe(
            '/campaigns/c1/battles/b2'
        );
    });

    it('links categories with a DM page and leaves status effects as plain text', () => {
        renderDialog({
            ...empty,
            units: [{ id: 'u1', name: 'Goblin' }],
            races: [{ id: 'r1', name: 'Elf' }],
            statusEffects: [{ id: 'e1', name: 'Daze' }],
        });

        expect(
            screen.getByText('Goblin').closest('a')?.getAttribute('href')
        ).toBe('/campaigns/c1/dm/units/u1');
        expect(screen.getByText('Elf').closest('a')?.getAttribute('href')).toBe(
            '/campaigns/c1/dm/races/r1'
        );
        expect(screen.getByText('Daze').closest('a')).toBeNull();
    });

    it('closes through the footer button', () => {
        const onClose = renderDialog(empty);

        fireEvent.click(screen.getByText('rules.customConditions.close'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
