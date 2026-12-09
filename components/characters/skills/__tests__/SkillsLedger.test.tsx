// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SkillsLedger } from '../SkillsLedger';

import { DND_SKILLS } from '@/lib/constants/skills';
import type { SkillLedgerView } from '@/lib/utils/characters/skills/view';

afterEach(cleanup);

const view: SkillLedgerView = {
    rows: [
        {
            skill: 'perception',
            ability: 'wisdom',
            mod: 2,
            level: 1,
            bonus: 4,
            sources: [{ kind: 'background' }],
        },
    ],
    budget: [{ source: 'class', picked: 1, allowed: 2 }],
};

describe('SkillsLedger', () => {
    it('renders the skill, ability modifier, level, source and budget', () => {
        render(<SkillsLedger view={view} />);

        expect(screen.getByText('gameTerms.dndSkills.perception')).toBeTruthy();
        expect(
            screen.getByText('gameTerms.abilities.wisdom.short +2')
        ).toBeTruthy();
        expect(screen.getByText('characters.skills.level.1')).toBeTruthy();
        expect(
            screen.getByTitle('characters.skills.source.background')
        ).toBeTruthy();
        expect(screen.getByText('+4')).toBeTruthy();
        expect(screen.getByText(/characters.skills.budget.class/)).toBeTruthy();
    });

    it('renders a full, non-truncated name in each of the 18 rows', () => {
        const rows = DND_SKILLS.map((skill) => ({
            ...view.rows[0],
            skill,
            sources: [],
        }));

        render(<SkillsLedger view={{ rows, budget: [] }} />);

        expect(rows).toHaveLength(18);

        for (const skill of DND_SKILLS)
            expect(
                screen.getByText(`gameTerms.dndSkills.${skill}`)
            ).toBeTruthy();
    });

    it('hides the budget rows of the listed sources', () => {
        render(<SkillsLedger view={view} hideBudget={['class']} />);

        expect(screen.queryByText(/characters.skills.budget.class/)).toBeNull();
        expect(screen.getByText('gameTerms.dndSkills.perception')).toBeTruthy();
    });

    it('is read-only without onCycle', () => {
        render(<SkillsLedger view={view} />);

        expect(screen.queryByRole('button')).toBeNull();
    });

    it('lets the DM cycle a level', () => {
        const onCycle = vi.fn();

        render(<SkillsLedger view={view} onCycle={onCycle} />);

        fireEvent.click(screen.getByRole('button'));
        expect(onCycle).toHaveBeenCalledWith('perception');
    });

    it('hides the budget when no source allows picks', () => {
        render(<SkillsLedger view={{ ...view, budget: [] }} />);

        expect(screen.queryByText(/characters.skills.budget.class/)).toBeNull();
    });
});
