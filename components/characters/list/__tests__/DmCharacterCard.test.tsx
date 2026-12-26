// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { DmCharacterCard } from '@/components/characters/list/DmCharacterCard';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';
import { resolveClassEntries } from '@/systems/d20/rules/classes/entries';
import type { GameClassData } from '@/systems/d20/types/classes';
import type { CharacterListItem } from '@/types/characters';
import type { StoredClassEntry } from '@/types/characters/hero-classes';

const mocks = vi.hoisted(() => ({
    rules: vi.fn(),
    classMode: vi.fn(),
    system: vi.fn(),
}));

vi.mock('@/lib/hooks/campaigns', () => ({ useCampaignRules: mocks.rules }));
vi.mock('@/components/systems/use-hero-class-mode', () => ({
    useHeroClassMode: mocks.classMode,
}));
vi.mock('@/lib/hooks/systems', () => ({ useRuleSystem: mocks.system }));
vi.mock('@/components/character-profile/hero/HeroPortrait', () => ({
    HeroPortrait: () => null,
}));
vi.mock('@/components/common/entity/ActionsMenu', () => ({
    ActionsMenu: ({ actions }: { actions: { label: string }[] }) => (
        <ul>
            {actions.map((a) => (
                <li key={a.label}>{a.label}</li>
            ))}
        </ul>
    ),
}));

const fighter = {
    id: 'f',
    name: 'Воїн',
    hitDie: 10,
    subclasses: [],
} as unknown as GameClassData;

const character = {
    id: 'c',
    campaignId: 'camp',
    type: 'PLAYER',
    controlledBy: null,
    name: 'Х',
    level: 3,
    class: 'Воїн',
    race: 'Людина',
    subrace: null,
    avatar: null,
    constitution: 14,
    archetype: null,
    armorClass: 10,
    initiative: 0,
} as unknown as CharacterListItem;

const renderCard = (c: CharacterListItem) =>
    render(
        <DmCharacterCard
            character={c}
            campaignId="camp"
            busy={false}
            actions={{ onDelete: vi.fn() }}
        />
    );

describe('DmCharacterCard initiative', () => {
    beforeEach(() => {
        mocks.rules.mockReturnValue({
            data: defaultRulesFor({ key: 'dnd5e' }),
        });
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
        });
        mocks.system.mockReturnValue({
            key: 'dnd5e',
            system: RULE_SYSTEM_REGISTRY.dnd5e,
            ready: true,
        });
    });
    afterEach(cleanup);

    const chip = () => screen.queryByText('characters.card.statInitiative');

    it.each([
        [{ initiative: 4, initiativeRolled: true as const }, '+4'],
        [{ initiative: 12 }, '12'],
    ])('shows the number of the sheet: %o', (sheetInitiative, shown) => {
        renderCard({ ...character, initiative: 77, sheetInitiative });

        expect(chip()).toBeTruthy();
        expect(screen.getByText(shown)).toBeTruthy();
        expect(screen.queryByText('77')).toBeNull();
    });

    it('says nothing when the server could not build the hero', () => {
        renderCard({ ...character, initiative: 77 });

        expect(chip()).toBeNull();
        expect(screen.queryByText('77')).toBeNull();
    });
});

describe('DmCharacterCard HP', () => {
    beforeEach(() => {
        mocks.rules.mockReturnValue({
            data: defaultRulesFor({ key: 'dnd5e' }),
        });
        mocks.system.mockReturnValue({
            key: 'dnd5e',
            system: RULE_SYSTEM_REGISTRY.dnd5e,
            ready: true,
        });
    });
    afterEach(cleanup);

    it('клас-режим: HP з класів, як у листі', () => {
        mocks.classMode.mockReturnValue({
            enabled: true,
            byId: { f: fighter },
            entriesOf: (stored: StoredClassEntry[]) =>
                resolveClassEntries(stored, { f: fighter } as never),
        });
        renderCard({ ...character, classes: [{ classId: 'f', level: 3 }] });

        expect(screen.getByText('28')).toBeTruthy();
    });

    it('без записів класів HP за формулою героя', () => {
        mocks.classMode.mockReturnValue({
            enabled: true,
            byId: { f: fighter },
            entriesOf: (stored: StoredClassEntry[]) =>
                resolveClassEntries(stored, { f: fighter } as never),
        });
        renderCard(character);

        expect(screen.queryByText('28')).toBeNull();
    });

    it('класи вимкнені в правилах — формула героя навіть із записами', () => {
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
        });
        renderCard({ ...character, classes: [{ classId: 'f', level: 3 }] });

        expect(screen.queryByText('28')).toBeNull();
    });
});

describe('DmCharacterCard baked max HP', () => {
    afterEach(cleanup);

    it('prefers the server baked maxHp over the base formula', () => {
        mocks.rules.mockReturnValue({
            data: defaultRulesFor({ key: 'dnd5e' }),
        });
        mocks.system.mockReturnValue({
            key: 'dnd5e',
            system: RULE_SYSTEM_REGISTRY.dnd5e,
            ready: true,
        });
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
        });
        renderCard({ ...character, maxHp: 77 });

        expect(screen.getByText('77')).toBeTruthy();
    });
});

describe('DmCharacterCard before the rules load', () => {
    afterEach(cleanup);

    it('renders no Level and HP chips until the system is known', () => {
        mocks.system.mockReturnValue({
            key: undefined,
            system: undefined,
            ready: false,
        });
        mocks.rules.mockReturnValue({ data: undefined });
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
        });
        renderCard(character);

        expect(screen.queryByText('HP')).toBeNull();
        expect(screen.queryByText('characters.card.statLevel')).toBeNull();
    });
});

describe('DmCharacterCard HP before the ruleset loads', () => {
    afterEach(cleanup);

    it('shows a dash instead of 0/0 while the system is ready but rules are not', () => {
        mocks.system.mockReturnValue({
            key: 'dnd5e',
            system: RULE_SYSTEM_REGISTRY.dnd5e,
            ready: true,
        });
        mocks.rules.mockReturnValue({ data: undefined });
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
        });
        renderCard(character);

        expect(screen.getByText('—')).toBeTruthy();
        expect(screen.getByText('HP').parentElement?.textContent).not.toMatch(
            /0/
        );
    });
});

describe('DmCharacterCard class line', () => {
    afterEach(cleanup);

    const setup = (
        key: 'dnd5e' | 'wfrp' | undefined,
        over: Partial<CharacterListItem> = {}
    ) => {
        mocks.rules.mockReturnValue({ data: undefined });
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
        });
        mocks.system.mockReturnValue(
            key
                ? { key, system: RULE_SYSTEM_REGISTRY[key], ready: true }
                : { key: undefined, system: undefined, ready: false }
        );
        renderCard({ ...character, ...over });
    };

    it('d20 shows the class', () => {
        setup('dnd5e');
        expect(screen.getByText(/Людина · Воїн/)).toBeTruthy();
    });

    it('a role the system names takes the place of the class', () => {
        setup('wfrp', { role: { name: 'Wizard', level: 2 } });
        expect(screen.getByText('Людина · Wizard 2')).toBeTruthy();
    });

    it('no class and no role leave no dangling dot', () => {
        setup('dnd5e', { class: '' });
        expect(screen.getByText('Людина')).toBeTruthy();
    });

    it('wfrp and not-ready rules hide the class', () => {
        setup('wfrp');
        expect(screen.queryByText(/Воїн/)).toBeNull();
        cleanup();
        setup(undefined);
        expect(screen.queryByText(/Воїн/)).toBeNull();
    });
});

describe('DmCharacterCard XP', () => {
    afterEach(cleanup);

    const setup = (key: 'dnd5e' | 'wfrp') => {
        const rules = defaultRulesFor({ key });

        mocks.rules.mockReturnValue({
            data: { ...rules, outOfCombat: { ...rules.outOfCombat, xp: true } },
        });
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
        });
        mocks.system.mockReturnValue({
            key,
            system: RULE_SYSTEM_REGISTRY[key],
            ready: true,
        });
        renderCard({ ...character, experience: 999999 });
    };

    it('d20 marks a hero with enough XP', () => {
        setup('dnd5e');

        expect(screen.getByText('characters.card.levelReady')).toBeTruthy();
        expect(screen.getByText('characters.card.statLevel')).toBeTruthy();
    });

    it('wfrp shows no level, however much XP the hero has', () => {
        setup('wfrp');

        expect(screen.queryByText('characters.card.levelReady')).toBeNull();
        expect(screen.queryByText('characters.card.statLevel')).toBeNull();
    });
});

describe('DmCharacterCard level-up menu', () => {
    beforeEach(() => {
        mocks.rules.mockReturnValue({ data: undefined });
        mocks.system.mockReturnValue({
            key: 'dnd5e',
            system: RULE_SYSTEM_REGISTRY.dnd5e,
            ready: true,
        });
    });
    afterEach(cleanup);

    const withLevelUp = (c: CharacterListItem) =>
        render(
            <DmCharacterCard
                character={c}
                campaignId="camp"
                busy={false}
                actions={{ onLevelUp: vi.fn(), onDelete: vi.fn() }}
            />
        );

    it('offers a plain level-up when the hero has no classes', () => {
        mocks.classMode.mockReturnValue({
            enabled: false,
            byId: {},
            entriesOf: () => [],
            isPending: false,
        });
        withLevelUp(character);

        expect(screen.getByText('characters.card.levelUp')).toBeTruthy();
    });

    it('hides it for a hero with classes: the server needs a class pick, which only the profile dialog sends', () => {
        mocks.classMode.mockReturnValue({
            enabled: true,
            byId: { f: fighter },
            entriesOf: (stored: StoredClassEntry[]) =>
                resolveClassEntries(stored, { f: fighter } as never),
            isPending: false,
        });
        withLevelUp({
            ...character,
            classes: [{ classId: 'f', level: 3 }],
        } as unknown as CharacterListItem);

        expect(screen.queryByText('characters.card.levelUp')).toBeNull();
    });
});
