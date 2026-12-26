import { beforeEach, describe, expect, it, vi } from 'vitest';

const getClaims = vi.hoisted(() => vi.fn());

const findCampaign = vi.hoisted(() => vi.fn());

const touchedModels = vi.hoisted(() => [] as string[]);

vi.mock('next/cache', () => ({
    revalidateTag: vi.fn(),
    unstable_cache: (fn: () => unknown) => fn,
}));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getClaims } }),
}));
vi.mock('@/lib/db', () => ({
    prisma: new Proxy(
        {},
        {
            get: (_target, model: string) =>
                model === 'campaign'
                    ? { findUnique: findCampaign }
                    : new Proxy(
                          {},
                          {
                              get: () => () => {
                                  touchedModels.push(model);

                                  throw new Error(`DB touched: ${model}`);
                              },
                          }
                      ),
        }
    ),
}));

import { dispatchedRoute } from './dispatched-route';

import * as artifacts from '@/app/api/campaigns/[id]/artifacts/route';
import * as battleAudio from '@/app/api/campaigns/[id]/battles/[battleId]/audio/route';
import * as inventory from '@/app/api/campaigns/[id]/characters/[characterId]/inventory/route';
import * as characterSystem from '@/app/api/campaigns/[id]/characters/[characterId]/system/[action]/route';
import * as characters from '@/app/api/campaigns/[id]/characters/route';
import * as deckOne from '@/app/api/campaigns/[id]/decks/[deckId]/route';
import * as decks from '@/app/api/campaigns/[id]/decks/route';
import * as deckUpload from '@/app/api/campaigns/[id]/decks/upload-url/route';
import * as inviteCode from '@/app/api/campaigns/[id]/invite-code/route';
import * as member from '@/app/api/campaigns/[id]/members/[memberId]/route';
import * as races from '@/app/api/campaigns/[id]/races/route';
import * as scenarioPage from '@/app/api/campaigns/[id]/scenario/[pageId]/route';
import * as scenarioSection from '@/app/api/campaigns/[id]/scenario/[pageId]/sections/[sectionId]/route';
import * as scenarioVersions from '@/app/api/campaigns/[id]/scenario/[pageId]/versions/route';
import * as scenarioMentions from '@/app/api/campaigns/[id]/scenario/mentions/route';
import * as scenarioReorder from '@/app/api/campaigns/[id]/scenario/reorder/route';
import * as scenario from '@/app/api/campaigns/[id]/scenario/route';
import * as scenarioSearch from '@/app/api/campaigns/[id]/scenario/search/route';
import * as spellOne from '@/app/api/campaigns/[id]/spells/[spellId]/route';
import * as spells from '@/app/api/campaigns/[id]/spells/route';
import * as trackOne from '@/app/api/campaigns/[id]/tracks/[trackId]/route';
import * as trackOrder from '@/app/api/campaigns/[id]/tracks/order/route';
import * as tracks from '@/app/api/campaigns/[id]/tracks/route';
import * as trackUpload from '@/app/api/campaigns/[id]/tracks/upload-url/route';
import * as units from '@/app/api/campaigns/[id]/units/route';

const artifactSets = dispatchedRoute('artifact-sets');

const artifactSetOne = dispatchedRoute('artifact-sets/:setId');

const mainSkills = dispatchedRoute('main-skills');

const mainSkillOne = dispatchedRoute('main-skills/:mainSkillId');

const duplicateSkill = dispatchedRoute('skills/:skillId/duplicate');

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';

type Handler = (req: Request, ctx: never) => Promise<Response>;

const ids = {
    id: 'c1',
    pageId: 'pg1',
    memberId: 'm1',
    mainSkillId: 'ms1',
    spellId: 'sp1',
    setId: 'as1',
    characterId: 'ch1',
    skillId: 'sk1',
    sectionId: 's1',
    trackId: 't1',
    battleId: 'b1',
    deckId: 'd1',
    action: 'level-up',
};

const cases: Array<[string, Handler]> = [
    ['DELETE members/:memberId', member.DELETE],
    ['POST invite-code', inviteCode.POST],
    ['POST main-skills', mainSkills.POST],
    ['PATCH main-skills/:mainSkillId', mainSkillOne.PATCH],
    ['DELETE main-skills/:mainSkillId', mainSkillOne.DELETE],
    ['POST spells', spells.POST],
    ['PATCH spells/:spellId', spellOne.PATCH],
    ['DELETE spells/:spellId', spellOne.DELETE],
    ['POST artifact-sets', artifactSets.POST],
    ['PATCH artifact-sets/:setId', artifactSetOne.PATCH],
    ['DELETE artifact-sets/:setId', artifactSetOne.DELETE],
    ['POST artifacts', artifacts.POST],
    ['PATCH characters/:characterId/inventory', inventory.PATCH],
    ['POST characters/:characterId/system/level-up', characterSystem.POST],
    ['POST characters', characters.POST],
    ['POST skills/:skillId/duplicate', duplicateSkill.POST],
    ['POST races', races.POST],
    ['POST units', units.POST],
    ['GET tracks', tracks.GET],
    ['POST tracks', tracks.POST],
    ['POST tracks/upload-url', trackUpload.POST],
    ['PATCH tracks/:trackId', trackOne.PATCH],
    ['DELETE tracks/:trackId', trackOne.DELETE],
    ['PUT tracks/order', trackOrder.PUT],
    ['POST battles/:battleId/audio', battleAudio.POST],
    ['GET decks', decks.GET],
    ['POST decks', decks.POST],
    ['GET decks/:deckId', deckOne.GET],
    ['PUT decks/:deckId', deckOne.PUT],
    ['DELETE decks/:deckId', deckOne.DELETE],
    ['POST decks/upload-url', deckUpload.POST],
    ['GET scenario', scenario.GET],
    ['POST scenario', scenario.POST],
    ['GET scenario/:pageId', scenarioPage.GET],
    ['PUT scenario/:pageId', scenarioPage.PUT],
    ['PATCH scenario/:pageId', scenarioPage.PATCH],
    ['DELETE scenario/:pageId', scenarioPage.DELETE],
    ['GET scenario/:pageId/versions', scenarioVersions.GET],
    ['POST scenario/:pageId/versions', scenarioVersions.POST],
    ['PATCH scenario/:pageId/sections/:sectionId', scenarioSection.PATCH],
    ['GET scenario/search', scenarioSearch.GET],
    ['GET scenario/mentions', scenarioMentions.GET],
    ['PUT scenario/reorder', scenarioReorder.PUT],
];

const asRole = (role: string | null) => {
    findCampaign.mockResolvedValue({
        id: 'c1',
        maxLevel: 20,
        rules: { system: { key: 'homm' } },
        members: role ? [{ userId: 'u1', role }] : [],
    });
};

describe('DM-операції: гравець і сторонній отримують 403 до будь-якого звернення до БД', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        touchedModels.length = 0;
        getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } });
    });

    it.each(cases)('%s — гравцю 403', async (_name, handler) => {
        asRole(CampaignRole.PLAYER);

        const res = await handler(
            new Request('http://x', { method: 'POST', body: '{}' }),
            { params: Promise.resolve(ids) } as never
        );

        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({ error: API_ERRORS.FORBIDDEN });
        expect(touchedModels).toEqual([]);
    });

    it.each(cases)('%s — не учаснику 403', async (_name, handler) => {
        asRole(null);

        const res = await handler(
            new Request('http://x', { method: 'POST', body: '{}' }),
            { params: Promise.resolve(ids) } as never
        );

        expect(res.status).toBe(403);
    });

    it('DM з кривим JSON — 400 { error }, а не 500', async () => {
        asRole(CampaignRole.DM);

        const res = await races.POST(
            new Request('http://x', { method: 'POST', body: '{oops' }),
            { params: Promise.resolve({ id: 'c1' }) } as never
        );

        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({
            error: API_ERRORS.INVALID_JSON,
        });
    });

    it('DM з невалідним тілом — 400 з error і issues', async () => {
        asRole(CampaignRole.DM);

        const res = await races.POST(
            new Request('http://x', { method: 'POST', body: '{}' }),
            { params: Promise.resolve({ id: 'c1' }) } as never
        );

        const body = await res.json();

        expect(res.status).toBe(400);
        expect(body.error).toBe(API_ERRORS.INVALID_BODY);
        expect(Array.isArray(body.issues)).toBe(true);
    });

    it.each(cases)('%s — без сесії 401', async (_name, handler) => {
        getClaims.mockResolvedValue({ data: null, error: null });

        const res = await handler(
            new Request('http://x', { method: 'POST', body: '{}' }),
            { params: Promise.resolve(ids) } as never
        );

        expect(res.status).toBe(401);
        expect(await res.json()).toMatchObject({
            error: API_ERRORS.UNAUTHORIZED,
        });
    });
});

vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: async (
        _id: string,
        fn: (tx: unknown) => unknown
    ) => fn({ $queryRaw: async () => [], $executeRaw: async () => 1 }),
    withCampaignRuntimeWrite: async (
        _id: string,
        fn: (tx: unknown) => unknown
    ) => fn({ $queryRaw: async () => [], $executeRaw: async () => 1 }),
}));
