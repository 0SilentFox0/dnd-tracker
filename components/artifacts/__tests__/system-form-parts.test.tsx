// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/components/systems/registry';
import { ArtifactForm } from '@/components/artifacts/form/ArtifactForm';
import { useRaceFormTabs } from '@/components/races/useRaceFormTabs';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { unitFormTabs } from '@/components/units/form/UnitFormFields';
import type { UnitFormFieldsState } from '@/lib/hooks/units/form';
import { makeT } from '@/lib/i18n/test/mock-t';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

const state = vi.hoisted(() => ({
    system: { key: 'wfrp' } as { key: string; modules?: string[] },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignRules: () => ({
        data: parseRules(initialRules(state.system)),
    }),
    useCampaignSystemSelection: () =>
        parseRules(initialRules(state.system)).system,
}));

beforeEach(() => mockMatchMedia(false));
afterEach(cleanup);

const tab = (name: string) => screen.queryByRole('tab', { name });

const wrap = (node: React.ReactNode) =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <ConfirmProvider>{node}</ConfirmProvider>
        </QueryClientProvider>
    );

const oldSword = { damageDice: '1d8', attackBonus: 1 };

const mountArtifact = (
    system: SystemSelection,
    initial: { slot: string; weapon?: object; systemStats?: unknown }
) => {
    state.system = system as typeof state.system;

    const onSubmit = vi.fn<(p: unknown) => Promise<void>>(async () => {});

    wrap(
        <ArtifactForm
            campaignId="c1"
            artifactSets={[]}
            mode="create"
            labels={{ title: 'n', submit: 'go', saving: '.', iconHint: '' }}
            initial={{
                name: 'Sword',
                description: '',
                rarity: '',
                icon: '',
                setId: '',
                abilities: [],
                abilityIssues: [],
                ...initial,
            }}
            actions={{ onSubmit, cancelHref: '/x' }}
        />
    );

    return onSubmit;
};

const WEAPON_TAB = 'artifacts.form.tabs.weapon';

const UNREAD = 'wfrpEquipmentEditor.unreadGear';

const openItemTab = () =>
    fireEvent.click(tab('artifacts.form.tabs.item') as HTMLElement);

describe('the system decides which gear editors the artifact form shows', () => {
    it('WFRP has no 5e weapon tab, set selector or property', () => {
        mountArtifact({ key: 'wfrp' }, { slot: 'weapon' });

        expect(tab(WEAPON_TAB)).toBeNull();
        expect(document.getElementById('artifact-set')).toBeNull();
        openItemTab();
        expect(document.getElementById('item-property')).toBeNull();
        expect(screen.queryByText(UNREAD)).toBeNull();
    });

    it('WFRP has no 5e armour tab', () => {
        mountArtifact({ key: 'wfrp' }, { slot: 'armor' });

        expect(tab('artifacts.form.tabs.armor')).toBeNull();
    });

    it('an old item with 5e weapon data and no stats is told apart and kept', async () => {
        const onSubmit = mountArtifact(
            { key: 'wfrp' },
            { slot: 'weapon', weapon: oldSword }
        );

        expect(screen.getByText(UNREAD)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'go' }));
        await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled());
        expect(onSubmit.mock.calls[0][0]).toMatchObject({ weapon: oldSword });
    });

    it('no warning once the item has stats of the system', () => {
        mountArtifact(
            { key: 'wfrp' },
            { slot: 'weapon', weapon: oldSword, systemStats: { type: 'gear' } }
        );

        expect(screen.queryByText(UNREAD)).toBeNull();
    });

    it('5e keeps the weapon tab and the property, sets with their module only', () => {
        mountArtifact({ key: 'dnd5e' }, { slot: 'weapon' });

        expect(tab(WEAPON_TAB)).toBeTruthy();
        expect(document.getElementById('artifact-set')).toBeNull();
        openItemTab();
        expect(document.getElementById('item-property')).toBeTruthy();
    });

    it('a composition with item sets has the set selector', () => {
        mountArtifact({ key: 'homm' }, { slot: 'weapon' });

        expect(document.getElementById('artifact-set')).toBeTruthy();
    });
});

const unitEditor = (system: SystemSelection): UnitFormFieldsState =>
    ({
        form: {
            data: {
                cr: 2,
                attacks: [
                    {
                        name: 'Claw',
                        attackBonus: 3,
                        damageDice: '1d6',
                        damageType: 'slashing',
                    },
                ],
            },
            change: vi.fn(),
        },
        options: {
            races: [],
            spells: [],
            monsterStats: false,
            scales: [],
            system: system.key,
            modules: system.modules,
        },
        abilities: { errors: 0 },
    }) as never;

const unitContent = (system: SystemSelection, label: string) =>
    unitFormTabs({ campaignId: 'c', editor: unitEditor(system), t: makeT() }).find(
        (t) => t.label === `units.form.tabs.${label}`
    )?.content;

describe('unit form fields follow the composition', () => {
    it.each([
        ['wfrp', false],
        ['dnd5e', true],
    ])('%s: attack bonus and weapon traits', (key, shown) => {
        wrap(<>{unitContent({ key }, 'actions')}</>);

        expect(!!document.getElementById('attack-bonus-0')).toBe(shown);
        expect(
            !!document.getElementById('attack-0-trait-finesse')
        ).toBe(shown);
    });

    it.each([
        ['with the lair module', undefined, true],
        ['without it', [], false],
    ])('lair resistances %s', (_, modules, shown) => {
        const system = parseRules(
            initialRules({ key: 'dnd5e', modules })
        ).system;

        wrap(<>{unitContent(system, 'combat')}</>);

        expect(!!document.getElementById('lair-resistances')).toBe(shown);
    });
});

function RaceTabs() {
    const tabs = useRaceFormTabs({
        campaignId: 'c1',
        form: {
            data: {
                name: 'Elf',
                icon: '',
                availableSkills: [],
                disabledSkills: [],
                abilities: [],
            },
            set: vi.fn(),
        },
    });

    return (
        <div>
            {tabs.map((x) => (
                <span key={x.id}>{x.id}</span>
            ))}
        </div>
    );
}

describe('race form', () => {
    it.each([
        ['wfrp', false],
        ['dnd5e', true],
    ])('%s: ability score modifiers', (key, shown) => {
        state.system = { key };
        wrap(<RaceTabs />);

        expect(!!within(document.body).queryByText('stats')).toBe(shown);
    });
});
