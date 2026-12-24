/**
 * @vitest-environment happy-dom
 */
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ writable: true }));

vi.mock('@/lib/hooks/common', async (importActual) => ({
    ...(await importActual<typeof import('@/lib/hooks/common')>()),
    useCanEditContent: () => h.writable,
}));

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

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { Skill } from '@/systems/skilltrees/types';
import { SkillRow } from '@/systems/skilltrees/ui/content/skills/list/SkillRow';

function minimalSkill(overrides: Partial<Skill> = {}): Skill {
    return {
        id: 'skill-1',
        campaignId: 'c1',
        name: 'Fireball',
        description: 'Boom',
        icon: null,
        spellId: null,
        spellGroupId: null,
        createdAt: new Date(),
        spell: null,
        spellGroup: null,
        ...overrides,
    };
}

const actions = { onDelete: vi.fn(), onDuplicate: vi.fn() };

describe('SkillRow', () => {
    beforeEach(() => {
        h.writable = true;
    });
    afterEach(cleanup);

    it('renders name and description', () => {
        renderWithConfirm(<SkillRow skill={minimalSkill()} campaignId="c1" />);
        expect(screen.getByText('Fireball')).toBeInTheDocument();
        expect(screen.getByText('Boom')).toBeInTheDocument();
    });

    it('links Edit to the skill page', () => {
        renderWithConfirm(
            <SkillRow skill={minimalSkill()} campaignId="camp-1" />
        );
        expect(
            screen.getByRole('link', { name: 'common.actions.edit' })
        ).toHaveAttribute('href', '/campaigns/camp-1/dm/system/skills/skill-1');
    });

    it('renders without abilitySummary', () => {
        renderWithConfirm(
            <SkillRow
                skill={minimalSkill({ abilitySummary: undefined })}
                campaignId="c1"
            />
        );
        expect(screen.getByText('Fireball')).toBeInTheDocument();
    });

    it('shows the spell upgrade line when a spell is attached', () => {
        renderWithConfirm(
            <SkillRow
                skill={minimalSkill({
                    spell: { id: 'sp', name: 'Spark' } as Skill['spell'],
                })}
                campaignId="c1"
            />
        );
        expect(
            screen.getByText('skills.card.spellUpgrade')
        ).toBeInTheDocument();
        expect(screen.getByText('Spark')).toBeInTheDocument();
    });

    it('shows the actions menu for editors', () => {
        renderWithConfirm(
            <SkillRow
                skill={minimalSkill()}
                campaignId="c1"
                actions={actions}
            />
        );
        expect(screen.getByLabelText('skills.card.menu')).toBeInTheDocument();
    });

    it('hides the menu and Edit for read-only viewers', () => {
        h.writable = false;

        const { container } = renderWithConfirm(
            <SkillRow
                skill={minimalSkill()}
                campaignId="c1"
                actions={actions}
            />
        );

        expect(container.querySelector('.col-span-2')).toBeNull();
        expect(screen.queryByLabelText('skills.card.menu')).toBeNull();
        expect(
            screen.queryByRole('link', { name: 'common.actions.edit' })
        ).toBeNull();
    });

    it('truncates a long title', () => {
        renderWithConfirm(
            <SkillRow
                skill={minimalSkill({ name: 'x'.repeat(200) })}
                campaignId="c1"
            />
        );

        const title = screen.getByText('x'.repeat(200));

        expect(title.className).toContain('truncate');
        expect(title.parentElement?.className).toContain('min-w-0');
    });
});
