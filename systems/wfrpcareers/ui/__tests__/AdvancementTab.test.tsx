// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { sheetFixture } from '@/components/character-profile/__tests__/sheet-fixture';
import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import { AdvancementTab } from '@/systems/wfrpcareers/ui/AdvancementTab';
import type { CharacterSheet } from '@/types/characters/sheet';
import type { FeatEntry } from '@/types/content/feats';

enableRealIntl();

const mocks = vi.hoisted(() => ({
    character: { data: undefined as unknown },
    feats: { data: undefined as unknown },
    careers: { data: [] as unknown },
    rules: { edition: undefined as unknown },
    buy: vi.fn(),
    undo: vi.fn(),
}));

vi.mock('@/lib/hooks/characters', () => ({
    useCharacter: () => mocks.character,
}));
vi.mock('@/systems/wfrpcareers/hooks/useCareers', async (orig) => ({
    ...(await orig<object>()),
    useCareers: () => mocks.careers,
}));
vi.mock('@/systems/wfrpcareers/hooks', async (orig) => ({
    ...(await orig<object>()),
    useCareerOps: () => ({
        setCareer: vi.fn(),
        advanceCareer: vi.fn(),
        revertCareer: vi.fn(),
        tickTrapping: vi.fn(),
        isPending: false,
    }),
    useAdvance: () => ({
        buy: mocks.buy,
        undo: mocks.undo,
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({
        data: {
            ...defaultRulesFor({ key: 'wfrp' }),
            edition: mocks.rules.edition,
        },
    }),
}));
vi.mock('@/lib/hooks/feats', () => ({ useFeats: () => mocks.feats }));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/common')>()),
    useConfirm: () => vi.fn(),
}));

const feat = (
    id: string,
    xpCost: number | null,
    maxRank: number | null
): FeatEntry => ({
    id,
    name: `Feat ${id}`,
    icon: null,
    type: 'general',
    prerequisite: {},
    repeatable: false,
    xpCost,
    maxRank,
    description: null,
    abilities: [],
    choices: [],
});

const characteristics = (over: Record<string, unknown> = {}) => ({
    base: {},
    advances: {},
    skillAdvances: {},
    talents: {},
    ledger: [],
    ...over,
});

const mount = ({
    experience = 100,
    chars = {},
    isDM = false,
}: {
    experience?: number;
    chars?: Record<string, unknown>;
    isDM?: boolean;
} = {}) => {
    mocks.character.data = {
        experience,
        characteristics: characteristics(chars),
    };

    const sheet = {
        ...sheetFixture,
        system: 'wfrp',
        viewer: { isDM, isOwner: !isDM },
        wfrp: {
            characteristics: [],
            skills: [
                {
                    key: 'athletics',
                    characteristic: 'ag',
                    target: 30,
                    advances: 0,
                    trained: false,
                    kind: 'basic',
                },
            ],
        },
    } as unknown as CharacterSheet;

    return render(
        <ProfileProvider
            campaignId="c"
            characterId="ch"
            sheet={sheet}
            canEdit={false}
        >
            <AdvancementTab />
        </ProfileProvider>
    );
};

const entry = (
    id: string,
    key: string,
    kind: 'characteristic' | 'talent' = 'characteristic'
) => ({ id, at: '2026-11-05T10:00:00Z', kind, key, from: 0, to: 1, cost: 25 });

describe('AdvancementTab', () => {
    beforeEach(() => {
        mocks.feats.data = [feat('f1', 100, 2)];
    });

    afterEach(() => {
        cleanup();
        mocks.buy.mockClear();
        mocks.undo.mockClear();
        mocks.careers.data = [];
        mocks.rules.edition = undefined;
    });

    it('shows the XP balance net of the ledger and the next price from the rules', () => {
        mount({
            experience: 100,
            chars: { ledger: [entry('e1', 'ws')], advances: { ws: 1 } },
        });

        expect(screen.getByText('75')).toBeTruthy();
        expect(
            screen.getAllByRole('button', { name: 'Купити · 25' }).length
        ).toBeGreaterThan(0);
    });

    it('shows the characteristic value with mutation modifiers', () => {
        const effects = [{ type: 'characteristic', key: 'ws', amount: -10 }];

        mount({
            chars: {
                corruption: {
                    points: 1,
                    mutations: [
                        {
                            id: 'm',
                            at: '2026-01-01T00:00:00.000Z',
                            kind: 'physical',
                            roll: 1,
                            text: 'x',
                            effects,
                        },
                    ],
                },
            },
        });

        expect(screen.getByText('20')).toBeTruthy();
    });

    it('blocks a talent the server would refuse as excluded', () => {
        const passive = (effects: object[]) => [
            { id: 'a1', trigger: { event: 'passive' }, effects },
        ];

        mocks.feats.data = [
            {
                ...feat('ward', 100, 1),
                abilities: passive([
                    { kind: 'wfrpTalent', talent: 'magicResistance' },
                ]),
            },
            {
                ...feat('mage', 100, 1),
                abilities: passive([
                    { kind: 'wfrpSpellList', spellLists: ['Fire'] },
                ]),
            },
        ] as FeatEntry[];

        mount({ chars: { talents: { mage: 1 } } });

        expect(screen.getByRole('button', { name: 'Виключено' })).toHaveProperty(
            'disabled',
            true
        );
    });

    it('buys a characteristic with the right request', () => {
        mount({ experience: 100 });

        fireEvent.click(
            screen.getAllByRole('button', { name: 'Купити · 25' })[0]
        );

        expect(mocks.buy).toHaveBeenCalledWith({
            kind: 'characteristic',
            key: 'ws',
        });
    });

    it('disables buying when XP is short and at the limit', () => {
        mount({ experience: 5, chars: { advances: { ws: 40 } } });

        const buttons = screen.getAllByRole('button');

        expect(
            buttons
                .filter((b) => b.textContent === 'Ліміт')
                .every((b) => (b as HTMLButtonElement).disabled)
        ).toBe(true);
        expect(
            buttons
                .filter((b) => b.textContent === 'Купити · 25')
                .every((b) => (b as HTMLButtonElement).disabled)
        ).toBe(true);
    });

    it('prices talents per rank and buys by feat id', () => {
        mount({ experience: 500, chars: { talents: { f1: 1 } } });

        expect(screen.getByText('Ранг 1/2')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Купити · 200' }));

        expect(mocks.buy).toHaveBeenCalledWith({ kind: 'talent', key: 'f1' });
    });

    it('renders a talent missing from the catalog as unknown', () => {
        mount({ chars: { talents: { gone: 2 } } });

        expect(screen.getAllByText('Невідомий талант').length).toBeGreaterThan(
            0
        );
        expect(screen.getByText('Ранг 2')).toBeTruthy();
    });

    it('marks out-of-career items with the multiplier and prices them x2; in-list items stay at base', () => {
        mocks.careers.data = [
            {
                id: 'car',
                name: 'Soldier',
                icon: null,
                class: null,
                tiers: [
                    {
                        name: 'Recruit',
                        characteristics: ['ws'],
                        skills: [],
                        talents: [],
                        trappings: [],
                    },
                    ...Array.from({ length: 3 }, () => ({
                        name: '',
                        characteristics: [],
                        skills: [],
                        talents: [],
                        trappings: [],
                    })),
                ],
            },
        ];

        mount({
            experience: 500,
            chars: { career: { careerId: 'car', tier: 1, ticks: [] } },
        });

        expect(
            screen.getAllByRole('button', { name: 'Купити · 25' })
        ).toHaveLength(1);
        expect(
            screen.getAllByRole('button', { name: 'Купити · 50' }).length
        ).toBeGreaterThan(0);
        expect(screen.getAllByText("Поза кар'єрою ×2").length).toBeGreaterThan(
            0
        );

        mocks.careers.data = [];
    });

    it('canon: what the server refuses outside the career cannot be bought', () => {
        mocks.careers.data = [
            {
                id: 'car',
                name: 'Soldier',
                icon: null,
                class: null,
                tiers: Array.from({ length: 4 }, () => ({
                    name: '',
                    characteristics: [],
                    skills: [],
                    talents: ['f2'],
                    trappings: [],
                })),
            },
        ];
        mocks.feats.data = [feat('f1', 100, 2), feat('f2', 100, 2)];
        mocks.rules.edition = { preset: 'canon5e' };

        mount({
            experience: 5000,
            chars: { career: { careerId: 'car', tier: 1, ticks: [] } },
        });

        const rowOf = (name: string) => screen.getByText(name).closest('li')!;

        const closed = within(rowOf('Feat f1')).getByRole('button');

        expect(closed.textContent).toBe('Закрито');
        expect(closed).toHaveProperty('disabled', true);
        expect(rowOf('Feat f1').textContent).toContain(
            "Поза кар'єрою не купується"
        );
        expect(
            within(rowOf('Feat f2')).getByRole('button', { name: /Купити/ })
        ).toHaveProperty('disabled', false);
        // a characteristic stays for sale outside the career
        expect(
            within(rowOf('Володіння зброєю')).getByRole('button', { name: /Купити/ })
        ).toHaveProperty('disabled', false);
    });

    it('keeps the base price when the career row is gone', () => {
        mount({
            experience: 500,
            chars: { career: { careerId: 'gone', tier: 1, ticks: [] } },
        });

        expect(screen.queryByText("Поза кар'єрою ×2")).toBeNull();
        expect(
            screen.getAllByRole('button', { name: 'Купити · 25' }).length
        ).toBeGreaterThan(0);
    });

    it('offers undo on the last ledger entry to the DM only', () => {
        const chars = {
            advances: { ws: 1, bs: 1 },
            ledger: [entry('e1', 'ws'), entry('e2', 'bs')],
        };

        mount({ chars, isDM: true });

        const undo = screen.getAllByRole('button', { name: 'Відкотити' });

        expect(undo).toHaveLength(1);

        fireEvent.click(undo[0]);

        expect(mocks.undo).toHaveBeenCalled();

        cleanup();
        mount({ chars, isDM: false });

        expect(screen.queryByRole('button', { name: 'Відкотити' })).toBeNull();
    });
});
