// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { PropertyFields } from '@/components/artifacts/form/ArtifactPropertyFields';
import { ItemsEditTab } from '@/components/character-profile/profile-editor/ItemsEditTab';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { AttackType } from '@/lib/constants/battle';
import { readArtifactsList } from '@/lib/server/artifacts/read-artifacts-list';
import { armorStatsColumns } from '@/lib/utils/artifacts/armor-stats';
import { weaponStatsColumns } from '@/lib/utils/artifacts/weapon-stats';
import { itemStatsColumns } from '@/lib/utils/items/item-stats';
import type { ArtifactListItem } from '@/types/content/artifacts';

const gear = itemStatsColumns({ unique: false }).modifiers;

const row = (
    id: string,
    slot: string,
    modifiers: Array<{ type: string; value: string }> = []
) => ({
    id,
    name: id,
    slot,
    icon: null,
    setId: null,
    rarity: null,
    description: null,
    abilities: [],
    modifiers,
});

const stored = [
    row('Flaming', 'weapon', [
        ...weaponStatsColumns({ damageBonus: 1 }).modifiers,
        ...itemStatsColumns({
            property: { appliesTo: { kinds: ['weapon'] } },
        }).modifiers,
    ]),
    row('Resistant', 'armor', [
        ...itemStatsColumns({
            property: {
                appliesTo: { kinds: ['armor'] },
                nameTemplate: 'Resistant {base}',
            },
            parameter: {
                kind: 'damageType',
                options: [{ key: 'fire', label: 'Fire' }],
            },
        }).modifiers,
    ]),
    row('Dagger', 'weapon', [
        ...weaponStatsColumns({ damageDice: '1d4', traits: ['light'] })
            .modifiers,
        ...gear,
    ]),
    row('Longsword', 'weapon', [
        ...weaponStatsColumns({ damageDice: '1d8' }).modifiers,
        ...gear,
    ]),
    row('Dart', 'weapon', [
        ...weaponStatsColumns({ attackType: AttackType.RANGED }).modifiers,
        ...gear,
    ]),
    row('Moonbow', 'range_weapon'),
    row('Plate', 'armor', [
        ...armorStatsColumns({ category: 'heavy', base: 18, strength: 15 })
            .modifiers,
        ...gear,
    ]),
    row('Leather', 'armor', [
        ...armorStatsColumns({ category: 'light', base: 11 }).modifiers,
        ...gear,
    ]),
    row('Robe', 'armor'),
];

const state = vi.hoisted(() => ({ list: [] as unknown[] }));

vi.mock('@/lib/db', () => ({
    prisma: { artifact: { findMany: () => Promise.resolve(stored) } },
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({
        data: { system: { key: 'dnd5e' }, classes: { enabled: true } },
    }),
}));
vi.mock('@/lib/hooks/artifacts', () => ({
    useArtifactsList: () => ({ data: state.list }),
}));
vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({ sheet: {} }),
}));

const renderTab = (equipped: Record<string, string>) =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <ItemsEditTab
                campaignId="c"
                characterId="ch"
                ui={{} as never}
                state={
                    {
                        editor: {
                            equipped,
                            setEquipped: vi.fn(),
                            artifacts: state.list,
                        },
                    } as never
                }
            />
        </QueryClientProvider>
    );

const openSlot = async (title: RegExp) => {
    fireEvent.keyDown(screen.getByTitle(title), { key: 'Enter' });

    return (await screen.findAllByRole('menuitem')).map((item) => ({
        text: item.textContent,
        disabled: item.hasAttribute('data-disabled'),
    }));
};

const basesFor = (
    appliesTo: Parameters<typeof PropertyFields>[0]['property']['appliesTo']
) => {
    renderWithConfirm(
        <PropertyFields
            campaignId="c"
            name="New"
            property={{ appliesTo }}
            onChange={vi.fn()}
        />
    );

    return stored
        .map((a) => a.name)
        .filter((name) => screen.queryByRole('button', { name }));
};

beforeAll(async () => {
    state.list = JSON.parse(JSON.stringify(await readArtifactsList('c')));
});

afterEach(cleanup);

describe('readers of the artifact list', () => {
    it('equipment: a property is not offered, a worn unique artifact is locked', async () => {
        renderTab({ range_weapon: 'Moonbow' });

        const items = await openSlot(/^inventory\.grid\.slots\.weapon$/);

        expect(items.map((i) => i.text)).not.toContainEqual(
            expect.stringContaining('Flaming')
        );
        expect(items.find((i) => i.text?.includes('Moonbow'))?.disabled).toBe(
            true
        );
    });

    it('equipment: gear is worn twice, only a light weapon goes to the off hand', async () => {
        renderTab({ weapon: 'Dagger' });

        const items = await openSlot(/^inventory\.grid\.slots\.shield$/);

        expect(items.find((i) => i.text?.includes('Dagger'))?.disabled).toBe(
            false
        );
        expect(items.some((i) => i.text?.includes('Longsword'))).toBe(false);
    });

    it('equipment: a composed item with a parameter shows its name', () => {
        renderTab({ armor: 'Plate+Resistant~fire' });

        expect(
            screen.getByTitle(/"name":"Resistant Plate \(fire\)"/)
        ).toBeTruthy();
    });

    it('property bases: weapons without the properties themselves', () => {
        expect(basesFor({ kinds: ['weapon'] })).toEqual([
            'Dagger',
            'Longsword',
            'Dart',
            'Moonbow',
        ]);
    });

    it('property bases: the attack type of a thrown weapon', () => {
        expect(
            basesFor({ kinds: ['weapon'], attackType: AttackType.RANGED })
        ).toEqual(['Dart', 'Moonbow']);
    });

    it('property bases: armor by its stats and category', () => {
        expect(basesFor({ kinds: ['armor'] })).toEqual(['Plate', 'Leather']);
        cleanup();
        expect(
            basesFor({ kinds: ['armor'], armorCategories: ['heavy'] })
        ).toEqual(['Plate']);
    });

    it('the list sends only the records its readers use', () => {
        const sent = (state.list as ArtifactListItem[]).map((a) => [
            a.name,
            'modifiers' in a ? a.modifiers?.map((m) => m.type) : 'absent',
        ]);

        expect(Object.fromEntries(sent)).toEqual({
            Flaming: ['itemStats'],
            Resistant: ['itemStats'],
            Dagger: ['traits', 'itemStats'],
            Longsword: ['itemStats'],
            Dart: ['attackType', 'itemStats'],
            Moonbow: 'absent',
            Plate: ['armorCategory', 'armorBase', 'armorStrength', 'itemStats'],
            Leather: ['armorCategory', 'armorBase', 'itemStats'],
            Robe: 'absent',
        });
    });
});
