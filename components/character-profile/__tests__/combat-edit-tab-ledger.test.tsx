// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    useSkillLedger: vi.fn(),
    useChoiceRefs: vi.fn(() => ({ ready: true })),
}));

vi.mock('@/lib/hooks/characters', () => mocks);
vi.mock('@/components/characters/stats/SystemFormFields', () => ({
    SystemFormFields: () => null,
}));
vi.mock('@/components/characters/skills/CharacterSkillsSection', () => ({
    CharacterSkillsSection: ({
        ledger,
    }: {
        ledger: { view: unknown; cycle: (s: string) => void };
    }) => (
        <button onClick={() => ledger.cycle('stealth')}>
            {ledger.view ? 'ledger' : 'none'}
        </button>
    ),
}));

import { CombatEditTab } from '../profile-editor/CombatEditTab';

afterEach(cleanup);

const setup = (hideProgression = false) => {
    const setSkillLevel = vi.fn();

    const cycle = vi.fn();

    mocks.useSkillLedger.mockReturnValue({ view: { rows: [] }, cycle });

    const form = {
        formData: {
            basicInfo: {
                race: 'elf',
                level: 3,
                classes: [{ classId: 'c1', level: 3 }],
            },
            choices: { backgroundId: 'bg' },
        },
        abilityScores: { data: { strength: 10 } },
        skills: {
            data: { skills: { stealth: 1 } },
            handlers: { setSkillLevel },
        },
    };

    const state = {
        editor: { form },
        classesEnabled: true,
        heroClassMode: true,
    };

    const Ui = { StatsFields: () => null, hideProgression };

    render(
        <CombatEditTab
            state={state as never}
            ui={Ui as never}
            campaignId="c"
            armorClass={undefined}
        />
    );

    return { setSkillLevel, cycle };
};

describe('CombatEditTab skills ledger', () => {
    it('feeds the ledger with form state in edit mode', () => {
        const { setSkillLevel } = setup();

        expect(mocks.useChoiceRefs).toHaveBeenCalledWith('c', 'elf', {
            enabled: true,
        });

        const opts = mocks.useSkillLedger.mock.calls.at(-1)?.[0];

        expect(opts).toMatchObject({
            campaignId: 'c',
            classMode: true,
            level: 3,
            manual: { stealth: 1 },
            setSkillLevel,
        });
        expect(opts.state.classes).toEqual([{ classId: 'c1', level: 3 }]);
        expect(opts.state.backgroundId).toBe('bg');
    });

    it('lets the DM cycle a level through the ledger', () => {
        const { cycle } = setup();

        fireEvent.click(screen.getByText('ledger'));
        expect(cycle).toHaveBeenCalledWith('stealth');
    });

    it('renders no skills section when progression is hidden', () => {
        mocks.useChoiceRefs.mockClear();
        setup(true);
        expect(screen.queryByText('ledger')).toBeNull();
        expect(mocks.useChoiceRefs).toHaveBeenCalledWith('c', 'elf', {
            enabled: false,
        });
        expect(mocks.useSkillLedger.mock.calls.at(-1)?.[0].enabled).toBe(false);
    });
});
