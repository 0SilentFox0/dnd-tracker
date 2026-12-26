import type { ReactElement } from 'react';
import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { seedReadyMechanics } from '@/lib/utils/rules/mechanics/ready/seed';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';

const readCharacterSheet = vi.hoisted(() => vi.fn());

const requireCampaignMember = vi.hoisted(() => vi.fn());

const findFirst = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/characters/core/read/sheet', () => ({
    readCharacterSheet,
}));
vi.mock('@/lib/server/campaigns/access', () => ({ requireCampaignMember }));
vi.mock('@/lib/db', () => ({ prisma: { character: { findFirst } } }));
vi.mock('@/components/character-profile', () => ({
    CharacterProfile: () => null,
}));

import CharacterPage from '../page';

const DEFAULT_RULES = seedReadyMechanics(
    { system: { key: 'homm' } },
    defaultRulesFor({ key: 'homm' })
);

type Rendered = ReactElement<{
    queryKey: unknown;
    data: unknown;
    children: ReactElement<{
        queryKey: unknown;
        data: unknown;
        children: ReactElement<{
            characterId: string;
            initialTab?: string;
        }>;
    }>;
}>;

const render = async () => {
    const shell = (await CharacterPage({
        params: Promise.resolve({ id: 'c1' }),
        searchParams: Promise.resolve({ tab: 'magic' }),
    })) as ReactElement<{ children: ReactElement }>;

    return shell.props.children as Rendered;
};

describe('CharacterPage (server)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        requireCampaignMember.mockResolvedValue({
            userId: 'u1',
            isDM: false,
            campaign: { maxLevel: 20, rules: { system: { key: 'homm' } } },
        });
        findFirst.mockResolvedValue({ id: 'ch1' });
    });

    it('кладе в кеш лист із GET-обробника під ключем useCharacterSheet', async () => {
        const sheet = { identity: { name: 'Ліра' } };

        readCharacterSheet.mockResolvedValue(NextResponse.json(sheet));

        const el = await render();

        expect(readCharacterSheet).toHaveBeenCalledWith({
            id: 'c1',
            characterId: 'ch1',
            known: {
                userId: 'u1',
                isDM: false,
                maxLevel: 20,
                rules: DEFAULT_RULES,
            },
        });
        expect(el.type).toBe(PrefetchedQuery);
        expect(el.props.queryKey).toEqual(characterKeys.sheet('c1', 'ch1'));
        expect(el.props.data).toEqual(sheet);
        expect(el.props.children.props.queryKey).toEqual(
            campaignKeys.rules('c1')
        );
        expect(el.props.children.props.data).toEqual(DEFAULT_RULES);
        expect(el.props.children.props.children.props).toMatchObject({
            characterId: 'ch1',
            initialTab: 'magic',
        });
    });

    it('помилка обробника — без даних', async () => {
        readCharacterSheet.mockResolvedValue(
            NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        );

        expect((await render()).props.data).toBeNull();
    });

    it('немає персонажа — лист не читається', async () => {
        findFirst.mockResolvedValue(null);

        await render();

        expect(readCharacterSheet).not.toHaveBeenCalled();
    });

    it.each([
        ['homm', true],
        ['wfrp', false],
    ])('%s: offers a ready hero: %s', async (key, canGenerate) => {
        findFirst.mockResolvedValue(null);
        requireCampaignMember.mockResolvedValue({
            userId: 'u1',
            isDM: false,
            campaign: { maxLevel: 20, rules: { system: { key } } },
        });

        expect((await render()).props).toMatchObject({
            canCreate: true,
            canGenerate,
        });
    });
});
