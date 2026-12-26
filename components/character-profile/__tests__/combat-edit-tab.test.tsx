// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CombatEditTab } from '../profile-editor/CombatEditTab';

import type { HeroSkillsSectionProps } from '@/components/systems/types';

vi.mock('@/components/characters/stats/SystemFormFields', () => ({
    SystemFormFields: () => null,
}));
vi.mock('@/components/characters/skills/CharacterSkillsSection', () => ({
    CharacterSkillsSection: () => <p>plain skills</p>,
}));

afterEach(cleanup);

const SkillsSection = ({ campaignId, classMode }: HeroSkillsSectionProps) => (
    <p>
        skills of {campaignId}, class mode {String(classMode)}
    </p>
);

const setup = ({ levels, ...ui }: { levels?: true; hero?: object }) =>
    render(
        <CombatEditTab
            state={
                {
                    editor: {
                        form: {
                            formData: { basicInfo: {} },
                            characteristics: { data: {} },
                        },
                    },
                    classesEnabled: true,
                    heroClassMode: true,
                    scales: [],
                } as never
            }
            system={{
                ui: { StatsFields: () => null, ...ui } as never,
                def: { progression: { levels } } as never,
            }}
            campaignId="c"
            armorClass={undefined}
        />
    );

describe('CombatEditTab skills', () => {
    it('gives them to the section of the system', () => {
        setup({ levels: true, hero: { SkillsSection } });

        expect(screen.getByText('skills of c, class mode true')).toBeTruthy();
        expect(screen.queryByText('plain skills')).toBeNull();
    });

    it('shows plain checkboxes when the system has no section', () => {
        setup({ levels: true });

        expect(screen.getByText('plain skills')).toBeTruthy();
    });

    it('has none where heroes have no levels', () => {
        setup({ hero: { SkillsSection } });

        expect(screen.queryByText(/skills/)).toBeNull();
    });
});
