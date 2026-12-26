// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BasicEditTab } from '@/components/character-profile/tabs/BasicEditTab';
import type { DmCharacterEditor } from '@/lib/hooks/characters';

const h = vi.hoisted(() => ({ hero: undefined as unknown }));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({
        campaignId: 'c1',
        sheet: { system: 'd20', hp: { total: 7, lines: [] } },
    }),
}));

vi.mock('@/components/characters/basic/CharacterBasicInfo', () => ({
    CharacterBasicInfo: ({
        slots,
    }: {
        slots?: Record<'field' | 'action' | 'aside', React.ReactNode>;
    }) => (
        <div>
            {slots?.action}
            {slots?.aside}
            {slots?.field}
        </div>
    ),
}));

vi.mock('@/components/characters/stats/CharacterHpPreview', () => ({
    CharacterHpPreview: () => <div>hp-tile</div>,
}));

vi.mock('@/components/systems', () => ({
    systemUiOf: () => ({ hero: h.hero }),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: null }),
}));

vi.mock('@/lib/hooks/systems', () => ({
    useCampaignSystem: () => ({
        def: {
            lineage: true,
            identity: { alignments: true },
            progression: { levels: true, hpLabel: { chip: 'HP' } },
        },
        system: { key: 'd20', modules: [] },
    }),
}));

vi.mock('@/lib/utils/rules/systems/stats', () => ({
    statColumnsOf: () => new Set<string>(),
}));

afterEach(() => {
    cleanup();
    h.hero = undefined;
});

const editor = {
    form: {
        basicInfo: { data: { classes: [], level: 1 }, set: vi.fn() },
        abilityScores: { data: {} },
    },
    options: { members: [], races: [] },
    dmActions: { remove: vi.fn() },
} as unknown as DmCharacterEditor;

const show = (enabled = false) =>
    render(
        <BasicEditTab
            editor={editor}
            classMode={{
                enabled,
                byId: {},
                entriesOf: () => [],
                classes: [],
                pending: false,
            }}
        />
    );

describe('BasicEditTab', () => {
    it('renders the HP tile and no delete button', () => {
        show();

        expect(screen.getByText('hp-tile')).toBeTruthy();
        expect(screen.queryByText('characterProfile.basic.delete')).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('offers class rows only when the system has a class field', () => {
        const { unmount } = show(true);

        expect(screen.queryByRole('button')).toBeNull();
        unmount();

        h.hero = { ClassField: () => <p>class-field</p> };
        show(true);
        expect(screen.queryByText('class-field')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'characterProfile.basic.toClasses',
            })
        );
        expect(screen.getByText('class-field')).toBeTruthy();
    });
});
