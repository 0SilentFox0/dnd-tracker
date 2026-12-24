// @vitest-environment happy-dom
import type { ComponentType, ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/systems/skilltrees/ui/content/skills/SkillsList', () => ({
    SkillsList: (p: { campaignId: string }) => (
        <p>{`skills-list:${p.campaignId}`}</p>
    ),
}));
vi.mock('@/systems/skilltrees/ui/content/skills/SkillsPrint', () => ({
    SkillsPrint: (p: { campaignId: string; campaignName: string }) => (
        <p>{`print:${p.campaignId}:${p.campaignName}`}</p>
    ),
}));
vi.mock('@/lib/providers/prefetched-query-client', () => ({
    SeedQuery: (p: {
        queryKey: unknown[];
        data: unknown[];
        seededAt: number;
        children: ReactNode;
    }) => (
        <div
            data-testid="seed"
            data-seed={JSON.stringify([p.queryKey, p.data, p.seededAt])}
        >
            {p.children}
        </div>
    ),
}));
vi.mock('@/systems/skilltrees/ui/content/skills/EditSkill', () => ({
    EditSkillClient: (p: {
        skillId: string;
        spells: { name: string }[];
        initialMainSkills: { name: string }[];
    }) => (
        <p>{`edit:${p.skillId}:${p.spells[0]?.name}:${p.initialMainSkills[0]?.name}`}</p>
    ),
}));
vi.mock('@/systems/skilltrees/ui/content/skills/form/SkillCreateForm', () => ({
    SkillCreateForm: (p: { spells: { name: string }[] }) => (
        <p>{`skill-new:${p.spells[0]?.name}`}</p>
    ),
}));
vi.mock('@/systems/skilltrees/ui/content/main-skills/MainSkillsList', () => ({
    MainSkillsList: (p: { initialMainSkills: { name: string }[] }) => (
        <p>{`ms-list:${p.initialMainSkills.map((m) => m.name).join(',')}`}</p>
    ),
}));
vi.mock(
    '@/systems/skilltrees/ui/content/main-skills/MainSkillEditForm',
    () => ({
        MainSkillEditForm: (p: { mainSkill: { name: string } }) => (
            <p>{`ms-edit:${p.mainSkill.name}`}</p>
        ),
    })
);
vi.mock('@/systems/skilltrees/ui/content/skill-tree/SkillTreesList', () => ({
    SkillTreesList: () => <p>trees</p>,
}));

import type { DmPageProps } from '@/components/systems/types';
import { SKILLTREES_META } from '@/systems/skilltrees/meta';
import { SKILLTREES_MODULE_UI } from '@/systems/skilltrees/ui';

const pages = SKILLTREES_MODULE_UI({} as never).dmPages ?? {};

const renderPage = (section: string, props: Partial<DmPageProps>) => {
    const Page: ComponentType<DmPageProps> | undefined = pages[section] as
        | ComponentType<DmPageProps>
        | undefined;

    if (!Page) throw new Error(`no page for ${section}`);

    return render(<Page campaignId="c" data={undefined} {...props} />);
};

const formData = {
    spells: [{ id: 'sp', name: 'Fireball' }],
    mainSkills: [{ id: 'm', name: 'Attack' }],
};

describe('skilltrees content pages', () => {
    afterEach(cleanup);

    it('skills section shows the list by default, seeded with the server rows', () => {
        renderPage('skills', { data: { skills: [{ id: 's' }], seededAt: 7 } });

        expect(screen.getByText('skills-list:c')).toBeTruthy();
        expect(
            JSON.parse(screen.getByTestId('seed').dataset.seed as string)
        ).toEqual([['skills', 'c'], [{ id: 's' }], 7]);
    });

    it('skills print view gets the campaign and the loaded data', () => {
        renderPage('skills', {
            view: { type: 'print' },
            data: { campaignName: 'Ashan' },
        });

        expect(screen.getByText('print:c:Ashan')).toBeTruthy();
    });

    it('skills new view hands the spell options to the create form', () => {
        renderPage('skills', { view: { type: 'new' }, data: formData });

        expect(screen.getByText('skill-new:Fireball')).toBeTruthy();
    });

    it('skills edit view passes the skill id, spells and branches', () => {
        renderPage('skills', {
            view: { type: 'edit', id: 's1' },
            data: formData,
        });

        expect(screen.getByText('edit:s1:Fireball:Attack')).toBeTruthy();
    });

    it('main skills section lists branches and edits the loaded one', () => {
        renderPage('main-skills', {
            data: [{ name: 'Attack' }, { name: 'Magic' }],
        });
        expect(screen.getByText('ms-list:Attack,Magic')).toBeTruthy();
        cleanup();

        renderPage('main-skills', {
            view: { type: 'edit', id: 'm' },
            data: { name: 'Magic' },
        });
        expect(screen.getByText('ms-edit:Magic')).toBeTruthy();
    });

    it('skill trees section renders the list', () => {
        renderPage('skill-trees', {});

        expect(screen.getByText('trees')).toBeTruthy();
    });

    it('declares a page for each of its dm sections', () => {
        for (const section of SKILLTREES_META.dmSections)
            expect(pages).toHaveProperty(section);
    });
});
