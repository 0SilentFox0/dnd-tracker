// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from './sheet-fixture';

import { ProfileEditor } from '@/components/character-profile/ProfileEditor';
import { SheetBadges } from '@/components/character-profile/sheet/SheetHeaderSlots';
import { MagicTab } from '@/components/character-profile/tabs/MagicTab';
import { SkillsTab } from '@/components/character-profile/tabs/SkillsTab';
import type { SystemHeroUi } from '@/components/systems/types';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import type { CharacterSheet } from '@/types/characters/sheet';

const h = vi.hoisted(() => ({
    hero: undefined as SystemHeroUi | undefined,
    choices: undefined as CharacterSheet['choices'],
    levelUp: vi.fn(),
    saved: vi.fn(),
    formData: { basicInfo: { level: 3 } },
    target: {
        character: { campaignId: 'c1', id: 'h1', entries: [] },
        onLeveled: () => {},
    },
}));

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignScales: () => [],
}));
vi.mock('@/components/systems', () => ({
    systemUiOf: () => ({ hero: h.hero }),
}));
vi.mock('@/components/systems/use-hero-class-mode', async () => {
    const { useNoClassMode } = await import('@/components/systems/compose');

    return { useHeroClassMode: useNoClassMode };
});
vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({
        campaignId: 'c1',
        characterId: 'h1',
        sheet: { ...sheetFixture, choices: h.choices },
        canEdit: true,
    }),
}));
vi.mock('@/lib/hooks/systems', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystem: () => ({
        def: {
            spells: false,
            inventory: false,
            progression: { levels: true },
        },
        system: { key: 'base' },
        ready: true,
    }),
}));
vi.mock('@/lib/hooks/notifications', () => ({
    useSeenOnOpen: () => new Set<string>(),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useProfileEditor: () => ({
        editor: {
            ready: true,
            form: {
                formData: h.formData,
                basicInfo: { set: vi.fn() },
                status: { isLoading: false, error: null },
                actions: { handleSubmit: vi.fn() },
            },
            options: { membersLoading: false },
            dmActions: { levelUp: h.levelUp, applyClassLevelUp: h.saved },
        },
        remove: vi.fn(),
        classLevelUp: h.target,
        showChoices: true,
    }),
}));
vi.mock('@/components/character-profile/hero/FeatsBlock', () => ({
    FeatsBlock: () => <div>feats</div>,
}));
vi.mock('@/components/character-profile/hero/RacePassive', () => ({
    RacePassive: () => null,
}));
vi.mock('@/components/character-profile/hero/SheetEffectsList', () => ({
    SheetEffectsList: () => null,
}));
vi.mock('@/components/character-profile/hero/ProfileSpellBook', () => ({
    ProfileSpellBook: () => null,
}));
vi.mock('@/components/character-profile/rest/ChargesList', () => ({
    ChargesList: () => null,
}));
vi.mock('@/components/character-profile/tabs/SlotPips', () => ({
    SlotPips: () => null,
}));
vi.mock('@/components/character-profile/tabs/BasicEditTab', () => ({
    BasicEditTab: () => null,
}));
vi.mock('@/components/character-profile/profile-editor/CombatEditTab', () => ({
    CombatEditTab: () => null,
}));
vi.mock('@/components/character-profile/profile-editor/PathEditTab', () => ({
    PathEditTab: () => null,
}));
vi.mock('@/components/character-profile/profile-editor/StoryEditTab', () => ({
    StoryEditTab: () => null,
}));
vi.mock(
    '@/components/character-profile/sheet/identity/SheetIdentityPanel',
    () => ({
        SheetIdentityPanel: (p: { badge?: ReactNode; body?: ReactNode }) => (
            <>
                {p.badge}
                {p.body}
            </>
        ),
    })
);

const choicesTab = () =>
    screen.queryByRole('tab', { name: 'common.tabs.choices' });

describe('hero slots of the profile', () => {
    beforeEach(() => mockMatchMedia(false));

    afterEach(() => {
        cleanup();
        h.hero = undefined;
        h.choices = undefined;
        vi.clearAllMocks();
    });

    it('a system without hero parts keeps the neutral blocks only', () => {
        render(
            <>
                <SheetBadges levels={false} onLevelUp={vi.fn()} />
                <SkillsTab levelUp={h.target} />
                <MagicTab />
            </>
        );

        expect(screen.getByText('feats')).toBeTruthy();
        expect(screen.queryByText(/^hero:/)).toBeNull();
    });

    it('renders the path, the picks badge and the spell nudge of the system', () => {
        h.hero = {
            PathTab: ({ levelUp }) => (
                <div>hero:path {levelUp?.character.id}</div>
            ),
            PendingPicks: () => <div>hero:pending</div>,
            SpellPicksNudge: () => <div>hero:nudge</div>,
        };

        render(
            <>
                <SheetBadges
                    levels={false}
                    PendingPicks={h.hero.PendingPicks}
                    onLevelUp={vi.fn()}
                />
                <SkillsTab levelUp={h.target} />
                <MagicTab />
            </>
        );

        expect(screen.getByText('hero:path h1')).toBeTruthy();
        expect(screen.getByText('hero:pending')).toBeTruthy();
        expect(screen.getByText('hero:nudge')).toBeTruthy();
    });

    it('the magic tab names where a spell of the choices comes from', () => {
        h.choices = {
            spellSources: { mark: { message: 'characterProfile.magic.pact' } },
        } as unknown as CharacterSheet['choices'];

        render(<MagicTab />);

        expect(
            screen.getByText('characterProfile.magic.fromChoices')
        ).toBeTruthy();
        expect(screen.getByText('characterProfile.magic.pact')).toBeTruthy();
    });

    it('the editor has no level-up button and no choices tab without the parts', () => {
        render(<ProfileEditor onDone={vi.fn()} />);

        expect(
            screen.getByRole('tab', { name: 'common.tabs.basic' })
        ).toBeTruthy();
        expect(choicesTab()).toBeNull();
        expect(screen.queryByText(/^hero:/)).toBeNull();
    });

    it('the editor hands the form and the level-up target to the parts', () => {
        h.hero = {
            LevelUp: ({ level, target, onLevelUp }) => (
                <button type="button" onClick={onLevelUp}>
                    hero:level {level} {target?.character.id}
                </button>
            ),
            ChoicesSection: ({ formData, onSaved }) => (
                <button type="button" onClick={() => onSaved({} as never)}>
                    hero:choices {formData.basicInfo.level}
                </button>
            ),
        };

        render(<ProfileEditor onDone={vi.fn()} />);

        fireEvent.click(
            screen.getByRole('button', { name: 'hero:level 3 h1' })
        );
        expect(h.levelUp).toHaveBeenCalledTimes(1);

        fireEvent.mouseDown(choicesTab()!);
        fireEvent.click(screen.getByRole('button', { name: 'hero:choices 3' }));
        expect(h.saved).toHaveBeenCalledTimes(1);
    });
});
