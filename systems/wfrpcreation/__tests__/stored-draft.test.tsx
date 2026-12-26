import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import PlayerDraftPage from '@/app/(app)/campaigns/[id]/character/draft/page';
import { updateDraft } from '@/app/api/campaigns/[id]/characters/[characterId]/draft/update-draft';
import { SystemDraftForm } from '@/components/systems/SystemDraftForm';
import { runCharacterOperation } from '@/lib/server/characters/operation-runner';
import { reviewOperation } from '@/lib/server/characters/operations/review';
import { parseRules } from '@/lib/utils/rules/schema';
import { LEGACY_CHARACTERS } from '@/systems/wfrp/__tests__/rules/legacy-fixtures';

const h = vi.hoisted(() => {
    const row: Record<string, unknown> = {};

    const character = {
        findFirst: vi.fn(async () => ({ ...row })),
        findUnique: vi.fn(async () => ({ ...row })),
        update: vi.fn(async ({ data }: { data: object }) =>
            Object.assign(row, data)
        ),
    };

    return {
        row,
        tx: { $queryRaw: vi.fn(async () => []), character },
        access: vi.fn(),
        member: vi.fn(),
        grant: vi.fn(),
    };
});

vi.mock('@/lib/db', () => ({
    prisma: {
        ...h.tx,
        $transaction: (fn: (tx: typeof h.tx) => unknown) => fn(h.tx),
    },
}));
vi.mock('@/lib/server/campaigns/access', () => ({
    requireCampaignMember: h.member,
}));
vi.mock('@/lib/utils/api/api-auth', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    requireCampaignAccess: h.access,
}));
vi.mock('@/lib/supabase/storage/avatar-storage', () => ({
    resolveAvatarForPersistence: vi.fn(async (avatar?: string) => ({
        ok: true,
        avatar,
    })),
}));
vi.mock('@/lib/server/characters/kit/grant-kit', () => ({
    grantStartingKit: h.grant,
}));

const { characteristics } = LEGACY_CHARACTERS[0];

const goal = {
    id: 'g1',
    text: 'Find the mill',
    kind: 'main',
    status: 'active',
    author: 'player',
};

const ids = { campaignId: 'camp', characterId: 'hero' };

const accessOf = (system: object, isDM: boolean) => ({
    userId: isDM ? 'dm' : 'player',
    isDM,
    campaign: { id: 'camp', rules: parseRules({ system }), members: [] },
});

beforeEach(() => {
    vi.clearAllMocks();

    for (const key of Object.keys(h.row)) delete h.row[key];

    Object.assign(h.row, {
        id: 'hero',
        campaignId: 'camp',
        controlledBy: 'player',
        type: 'player',
        status: 'pending',
        name: 'Magda',
        race: 'Human',
        class: '',
        classes: null,
        alignment: null,
        background: 'Born in a mill.',
        avatar: null,
        goals: [goal],
        characteristics: structuredClone(characteristics),
    });
});

describe.each([
    ['no module list', { key: 'wfrp' }],
    ['an empty module list', { key: 'wfrp', modules: [] }],
])(
    'a draft sent before creation was a module, campaign with %s',
    (_, system) => {
        it('opens in the wfrp form', async () => {
            h.member.mockResolvedValue({
                userId: 'player',
                campaign: { rules: { system } },
            });

            const page = (await PlayerDraftPage({
                params: Promise.resolve({ id: 'camp' }),
            })) as ReactElement;

            expect(page.type).toBe(SystemDraftForm);
            expect(page.props).toMatchObject({
                system,
                campaignId: 'camp',
                characterId: 'hero',
                initialIdentity: {
                    name: 'Magda',
                    background: 'Born in a mill.',
                    goals: [{ text: goal.text, kind: goal.kind }],
                },
            });
        });

        it('takes a new name and keeps its mechanics and goals', async () => {
            h.access.mockResolvedValue(accessOf(system, false));

            const response = await updateDraft(
                new Request('http://x', {
                    method: 'PATCH',
                    body: JSON.stringify({
                        name: 'Magda Mill',
                        goals: [{ text: goal.text, kind: goal.kind }],
                    }),
                }),
                ids.campaignId,
                ids.characterId
            );

            expect(response.status).toBe(200);
            expect(h.row).toMatchObject({
                name: 'Magda Mill',
                status: 'pending',
                goals: [goal],
            });
            expect(h.row.characteristics).toEqual(characteristics);
        });

        it('is approved with the hero it holds, no starting kit on top', async () => {
            await runCharacterOperation(
                reviewOperation,
                { ...ids, access: accessOf(system, true) as never },
                { action: 'approve' }
            );

            expect(h.row.status).toBe('active');
            expect(h.row.characteristics).toEqual(characteristics);
            expect(h.grant).not.toHaveBeenCalled();
        });
    }
);
