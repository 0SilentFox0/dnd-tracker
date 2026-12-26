// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BATTLE_FORMS, battleSent, loadedBattle } from './stored-forms/battle';
import {
    CAMPAIGN_FORMS,
    campaignSent,
    loadedProfile,
} from './stored-forms/campaign';
import { settled, type StoredForm, writeRow } from './stored-forms/harness';
import { loadedRules, RULES_FORMS, rulesSent } from './stored-forms/rules';
import { goalsSent, metaSent, STORY_FORMS } from './stored-forms/story';
import { WORLD_FORMS, worldMutations } from './stored-forms/world';

import '@/lib/test/install-systems';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('./stored-forms/harness')).fakePrisma,
}));
vi.mock('next/server', async (orig) => ({
    ...(await orig<object>()),
    after: () => {},
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/utils/api/access/as-dm', () => {
    const run = async (
        _: string,
        __: string,
        handler: (access: unknown) => unknown
    ) => handler({ userId: 'dm', isDM: true, campaign: {} });

    return { withDM: run, withAccess: run };
});
vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: () => {},
}));
vi.mock('@/lib/server/world/map/scene', () => ({
    treeChange: async () => null,
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: async () => ({ userId: 'dm', isDM: true, campaign: {} }),
    requireCampaignAccess: async () => ({
        userId: 'dm',
        isDM: true,
        campaign: {},
    }),
}));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: async (
        _: string,
        run: (tx: unknown) => unknown
    ) => run((await import('./stored-forms/harness')).fakePrisma),
    withCampaignRuntimeWrite: async (
        _: string,
        run: (tx: unknown) => unknown
    ) => run((await import('./stored-forms/harness')).fakePrisma),
}));
vi.mock('@/lib/hooks/scenario/useScenarioPageActions', () => ({
    useScenarioPageActions: () => ({
        isPending: false,
        updateMeta: async (_: string, data: unknown) => metaSent.push(data),
    }),
}));
vi.mock('@/lib/hooks/characters/editor/useCharacterGoals', () => ({
    useCharacterGoals: () => ({
        isPending: false,
        save: async (goals: unknown, seen?: string[]) => {
            goalsSent.push({ goals, seen });

            return true;
        },
    }),
}));
vi.mock('@/lib/hooks/battles/useBattles', () => {
    const mutation = () => ({
        isPending: false,
        mutate: (body: unknown) => battleSent.push(body),
    });

    return {
        useBattle: () => ({
            data: loadedBattle.data,
            isFetchedAfterMount: true,
        }),
        useCreateBattle: mutation,
        useUpdateBattle: mutation,
        useDeleteBattle: mutation,
    };
});
vi.mock('@/lib/api/battle-maps', () => ({
    updateBattleMap: async (_: string, __: string, body: unknown) => {
        battleSent.push(body);

        return body;
    },
}));
vi.mock('@/lib/hooks/battle-maps/editor/useWriteFailure', () => ({
    useWriteFailure: () => async (error: unknown) => {
        throw error;
    },
}));
vi.mock('@/lib/hooks/campaigns/useCampaignMutations', () => {
    const mutation = () => ({
        isPending: false,
        mutate: (body: unknown) => campaignSent.push(body),
    });

    return { useUpdateCampaign: mutation, useDeleteCampaign: mutation };
});
vi.mock('@/lib/cache/campaign-list', () => ({
    invalidateCampaignLists: () => {},
}));
vi.mock('@/lib/server/content/write-context', async (orig) => ({
    ...(await orig<object>()),
    afterContentCommit: () => {},
}));
vi.mock('@/systems/wfrpcreation/hooks/useRaceProfiles', () => ({
    useRaceProfiles: () => ({ data: loadedProfile.data, isPending: false }),
    useSaveRaceProfile: () => ({
        isPending: false,
        mutateAsync: async (body: unknown) => {
            campaignSent.push(body);

            return body;
        },
    }),
}));
vi.mock('@/systems/wfrpcareers/hooks/useCareers', async (orig) => ({
    ...(await orig<object>()),
    useCareers: () => ({ data: [] }),
}));
vi.mock('@/lib/hooks/systems-kit', async (orig) => ({
    ...(await orig<object>()),
    useFeats: () => ({ data: [] }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({
        data: loadedRules.data,
        isLoading: false,
        isError: false,
    }),
    useUpdateCampaignRules: () => ({
        isPending: false,
        // the base is left out: the view these rows are loaded from differs on purpose
        mutateAsync: async ({ _base, ...patch }: Record<string, unknown>) =>
            rulesSent.push(patch),
    }),
}));
vi.mock('@/lib/server/sessions/service', () => ({}));
vi.mock('@/lib/hooks/common/confirm/useConfirm', () => ({
    useConfirm: () => async () => true,
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => async () => true,
    useNotify: () => async () => {},
    useUnsavedChangesGuard: () => undefined,
    useImageSize: () => null,
}));
vi.mock('@/lib/hooks/world/maps/useWorldMapUpload', () => ({
    useWorldMapUpload: () => ({ upload: vi.fn(), discard: vi.fn() }),
}));
vi.mock('@/lib/hooks/world/travel/useWorldSessions', () => ({
    useWorldSessions: () => ({
        list: { data: [] },
        start: worldMutations.create,
        update: worldMutations.update,
    }),
}));
vi.mock('@/lib/hooks/world/useWorldNotes', () => ({
    useWorldNotes: () => ({
        create: worldMutations.create,
        update: worldMutations.update,
        remove: worldMutations.update,
    }),
}));

const FORMS: StoredForm[] = [
    ...WORLD_FORMS,
    ...STORY_FORMS,
    ...BATTLE_FORMS,
    ...CAMPAIGN_FORMS,
    ...RULES_FORMS,
];

const CASES = FORMS.flatMap((form) =>
    Object.entries(form.rows).map(
        ([label, row]) => [`${form.name}, ${label} row`, form, row] as const
    )
);

/** Every body the save sends goes through the server, one after another */
async function after(
    form: StoredForm,
    row: StoredForm['rows'][string],
    edit?: boolean
) {
    let stored = structuredClone(row);

    for (const body of await form.save(structuredClone(row), edit))
        stored = await form.store(stored, JSON.parse(JSON.stringify(body)));

    return stored;
}

const seen = (form: StoredForm, row: StoredForm['rows'][string]) =>
    settled(form.view?.(row) ?? row);

afterEach(cleanup);

describe('the comparison of rows', () => {
    it('tells a stored false, empty string or null from a key that is gone', () => {
        for (const value of [false, '', null])
            expect(settled({ a: value })).not.toEqual(settled({}));
    });
});

describe('a form over a stored row', () => {
    it.each(CASES)(
        '%s: saved without a change stays as it is',
        async (_, form, row) => {
            expect(seen(form, await after(form, row))).toEqual(
                seen(form, form.readAs?.(row) ?? row)
            );
        }
    );

    it.each(CASES)(
        '%s: one field edited changes only that one',
        async (_, form, row) => {
            const read = form.readAs?.(row) ?? row;

            expect(seen(form, await after(form, row, true))).toEqual(
                seen(form, writeRow(read, form.edit(read)))
            );
        }
    );
});
