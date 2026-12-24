// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    useSkillLedger: vi.fn(),
    useChoiceRefs: vi.fn(() => ({ ready: true })),
}));

vi.mock('@/systems/d20/hooks/hero', () => mocks);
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

import { HeroSkillsSection } from '@/systems/d20/ui/hero/HeroSkillsSection';

afterEach(cleanup);

const setup = () => {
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

    render(<HeroSkillsSection campaignId="c" form={form as never} classMode />);

    return { setSkillLevel, cycle };
};

describe('HeroSkillsSection', () => {
    it('feeds the ledger with form state in edit mode', () => {
        const { setSkillLevel } = setup();

        expect(mocks.useChoiceRefs).toHaveBeenCalledWith('c', 'elf');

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
});
