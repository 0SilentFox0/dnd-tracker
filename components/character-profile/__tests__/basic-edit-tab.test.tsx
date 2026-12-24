// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BasicEditTab } from '@/components/character-profile/tabs/BasicEditTab';
import type { HeroClassFieldProps } from '@/components/systems/types';
import type { DmCharacterEditor } from '@/lib/hooks/characters';

const h = vi.hoisted(() => ({ hero: undefined as unknown, classes: false }));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({
        campaignId: 'c1',
        sheet: { system: 'd20', hp: { total: 7, lines: [] } },
    }),
}));

vi.mock('@/components/characters/basic/CharacterBasicInfo', () => ({
    CharacterBasicInfo: ({
        classMode,
        classSlots,
    }: {
        classMode?: { Field: React.ComponentType<HeroClassFieldProps> };
        classSlots?: { action?: React.ReactNode; aside?: React.ReactNode };
    }) => (
        <div>
            {classSlots?.action}
            {classSlots?.aside}
            {classMode && (
                <classMode.Field value={[]} classes={[]} onChange={vi.fn()} />
            )}
        </div>
    ),
}));

vi.mock('@/components/characters/stats/CharacterHpPreview', () => ({
    CharacterHpPreview: () => <div>hp-tile</div>,
}));

vi.mock('@/components/systems', () => ({
    systemUiOf: () => ({ hideProgression: false, hero: h.hero }),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: null }),
}));

vi.mock('@/systems/d20/hooks/classes', () => ({
    useClassMode: () => ({ enabled: h.classes, byId: {}, classes: [] }),
}));

vi.mock('@/lib/hooks/systems', () => ({
    useCampaignSystem: () => ({
        def: { lineage: true, identity: { alignments: true } },
        system: { key: 'd20', modules: [] },
    }),
}));

vi.mock('@/lib/utils/rules/systems/stats', () => ({
    statColumnsOf: () => new Set<string>(),
}));

afterEach(() => {
    cleanup();
    h.hero = undefined;
    h.classes = false;
});

const editor = {
    form: {
        basicInfo: { data: { classes: [], level: 1 }, set: vi.fn() },
        abilityScores: { data: {} },
    },
    options: { members: [], races: [] },
    dmActions: { remove: vi.fn() },
} as unknown as DmCharacterEditor;

describe('BasicEditTab', () => {
    it('renders the HP tile and no delete button', () => {
        render(<BasicEditTab editor={editor} />);

        expect(screen.getByText('hp-tile')).toBeTruthy();
        expect(screen.queryByText('characterProfile.basic.delete')).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('offers class rows only when the system has a class field', () => {
        h.classes = true;

        const { unmount } = render(<BasicEditTab editor={editor} />);

        expect(screen.queryByRole('button')).toBeNull();
        unmount();

        h.hero = { ClassField: () => <p>class-field</p> };
        render(<BasicEditTab editor={editor} />);
        expect(screen.queryByText('class-field')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'characterProfile.basic.toClasses',
            })
        );
        expect(screen.getByText('class-field')).toBeTruthy();
    });
});
