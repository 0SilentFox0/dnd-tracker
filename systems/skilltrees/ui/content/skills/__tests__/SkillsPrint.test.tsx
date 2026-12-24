// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/systems/skilltrees/ui/content/skills/list/SkillCard', () => ({
    SkillCard: ({
        skill,
        printMode,
    }: {
        skill: { name: string };
        printMode?: boolean;
    }): ReactNode => <span>{`${skill.name}:${printMode}`}</span>,
}));

import { RAW } from '@/systems/skilltrees/__tests__/rules/tree/fixtures';
import type { Skill } from '@/systems/skilltrees/types';
import { SkillsPrint } from '@/systems/skilltrees/ui/content/skills/SkillsPrint';

const skill = (id: string, mainSkillId: string | null) =>
    ({ id, name: id, mainSkillId }) as Skill;

const show = (skills: Skill[]) =>
    render(
        <SkillsPrint
            campaignId="c1"
            campaignName="Ashan"
            skills={skills}
            mainSkills={[
                {
                    id: 'attack',
                    name: 'Attack',
                    color: 'red',
                    spellGroupName: null,
                },
                {
                    id: 'light',
                    name: 'Light',
                    color: 'gold',
                    spellGroupName: 'Light Magic',
                },
            ]}
            skillTrees={[{ id: 't1', skills: RAW }]}
        />
    );

const sectionOf = (heading: string) =>
    screen
        .getByRole('heading', { name: heading, level: 2 })
        .closest('section') as HTMLElement;

describe('SkillsPrint', () => {
    afterEach(cleanup);

    it('prints the branches with their skills by the place in the tree', () => {
        show([
            skill('i1', 'attack'),
            skill('o1', 'attack'),
            skill('atk-b', 'attack'),
            skill('loose', 'attack'),
            skill('l-o1', 'light'),
        ]);

        const attack = within(sectionOf('Attack'));

        expect(
            attack.getAllByText(/:true$/).map((el) => el.textContent)
        ).toEqual(['atk-b:true', 'o1:true', 'i1:true', 'loose:true']);
        expect(
            within(sectionOf('Light')).getByText('l-o1:true')
        ).toBeTruthy();
        expect(attack.queryByText('l-o1:true')).toBeNull();
    });

    it('says so when the campaign has no skills', () => {
        show([]);

        expect(screen.getByText('skills.print.empty')).toBeTruthy();
        expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    });
});
