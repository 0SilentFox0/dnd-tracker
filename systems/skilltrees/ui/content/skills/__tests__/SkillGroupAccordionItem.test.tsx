/**
 * @vitest-environment happy-dom
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { Accordion } from '@/components/ui/accordion';
import type { Skill } from '@/systems/skilltrees/types';
import { SkillGroupAccordionItem } from '@/systems/skilltrees/ui/content/skills/list/SkillGroupAccordionItem';

function renderItem(
    props: React.ComponentProps<typeof SkillGroupAccordionItem>
) {
    return renderWithConfirm(
        <Accordion type="single" collapsible>
            <SkillGroupAccordionItem {...props} />
        </Accordion>
    );
}

vi.mock('@/systems/skilltrees/hooks/useMainSkills', () => ({
    useMainSkills: () => ({ data: [] }),
}));
vi.mock('@/systems/skilltrees/hooks/useSkills', () => ({
    useUpdateSkill: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('next/link', () => ({
    default: ({
        children,
        href,
    }: {
        children: React.ReactNode;
        href: string;
    }) => <a href={href}>{children}</a>,
}));

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: ({
        alt,
        fallback,
    }: {
        alt: string;
        fallback: React.ReactNode;
    }) => (
        <span data-testid="skill-icon" title={alt}>
            {fallback}
        </span>
    ),
}));

function minimalSkill(overrides: Partial<Skill> = {}): Skill {
    return {
        id: 'skill-1',
        campaignId: 'c1',
        name: 'Скіл у групі',
        description: 'Опис',
        icon: null,
        spellId: null,
        spellGroupId: null,
        createdAt: new Date(),
        spell: null,
        spellGroup: null,
        ...overrides,
    };
}

describe('SkillGroupAccordionItem', () => {
    afterEach(cleanup);

    it('рендерить назву групи та кількість скілів', () => {
        renderItem({
            groupName: 'Бойові скіли',
            groupMenu: { onRename: vi.fn(), onRemoveAll: vi.fn() },
            skills: [
                minimalSkill({ id: 's1', name: 'Удар', description: null }),
                minimalSkill({ id: 's2', name: 'Блок', description: null }),
            ],
            campaignId: 'c1',
        });
        expect(screen.getByText('Бойові скіли')).toBeInTheDocument();
        expect(
            screen.getByText(
                'skills.group.count {"count":2} · skills.group.effects {"count":0}'
            )
        ).toBeInTheDocument();
    });

    it('рендерить скіли всередині групи', () => {
        renderItem({
            groupName: 'Група',
            groupMenu: undefined,
            skills: [minimalSkill({ name: 'Єдиний скіл', description: null })],
            campaignId: 'c1',
        });
        fireEvent.click(screen.getByRole('button', { name: /Група/i }));
        expect(screen.getByText('Єдиний скіл')).toBeInTheDocument();
    });

    it('не показує меню групи для isUngrouped або без groupId', () => {
        renderItem({
            groupName: 'Без групи',
            groupMenu: undefined,
            skills: [],
            campaignId: 'c1',
        });
        expect(
            screen.queryByRole('button', { name: /more|меню/i })
        ).not.toBeInTheDocument();
    });

    it('показує кнопку меню для групи з groupId', () => {
        renderItem({
            groupName: 'Група з меню',
            groupMenu: { onRename: vi.fn(), onRemoveAll: vi.fn() },
            skills: [],
            campaignId: 'c1',
        });

        const buttons = screen.getAllByRole('button');

        const accordionTrigger = screen.getByRole('button', {
            name: /Група з меню/i,
        });

        expect(accordionTrigger).toBeInTheDocument();

        const menuTrigger = buttons.find((b) => b !== accordionTrigger);

        expect(menuTrigger).toBeDefined();
        expect(menuTrigger).toBeInTheDocument();
    });
});
