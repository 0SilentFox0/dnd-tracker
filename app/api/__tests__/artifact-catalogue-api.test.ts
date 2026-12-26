import { beforeEach, describe, expect, it, vi } from 'vitest';

const getClaims = vi.hoisted(() => vi.fn());

const h = vi.hoisted(() => ({
    findCampaign: vi.fn(),
    readList: vi.fn(),
    readRows: vi.fn(),
    findArtifact: vi.fn(),
    listSets: vi.fn(),
    findSet: vi.fn(),
    embedRows: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getClaims } }),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findUnique: h.findCampaign },
        artifact: { findFirst: h.findArtifact },
    },
}));
vi.mock('@/lib/server/artifacts/read-artifacts-list', () => ({
    readArtifactsList: h.readList,
    readArtifactRows: h.readRows,
}));
vi.mock('@/lib/server/content/embeds', () => ({ embedRows: h.embedRows }));
vi.mock('@/systems/artifactsets/server/content/queries', async (orig) => ({
    ...(await orig<object>()),
    listArtifactSets: h.listSets,
    findArtifactSetInCampaign: h.findSet,
}));

import { dispatchedRoute } from './dispatched-route';

import * as artifactOne from '@/app/api/campaigns/[id]/artifacts/[artifactId]/route';
import * as artifacts from '@/app/api/campaigns/[id]/artifacts/route';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';

const sets = dispatchedRoute('artifact-sets');

const setOne = dispatchedRoute('artifact-sets/:setId');

const ctx = {
    params: Promise.resolve({ id: 'c1', artifactId: 'a1', setId: 's1' }),
};

type Handler = (req: Request, c: never) => Promise<Response>;

const cases: Array<[string, Handler, string]> = [
    ['artifacts list', artifacts.GET, 'http://x'],
    ['artifacts rows', artifacts.GET, 'http://x?rows=1'],
    ['artifact item', artifactOne.GET, 'http://x'],
    ['artifact sets list', sets.GET, 'http://x'],
    ['artifact set item', setOne.GET, 'http://x'],
];

const asRole = (role: string) =>
    h.findCampaign.mockResolvedValue({
        id: 'c1',
        maxLevel: 20,
        rules: { system: { key: 'homm', modules: ['artifactsets'] } },
        members: [{ userId: 'u1', role }],
    });

const reads = () => [
    h.readList,
    h.readRows,
    h.findArtifact,
    h.listSets,
    h.findSet,
];

describe('the artifact and set catalogue is the DM’s: unissued treasure is not listed to players', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } });

        const row = {
            id: 'a1',
            campaignId: 'c1',
            name: 'Secret',
            artifacts: [],
        };

        h.readList.mockResolvedValue([row]);
        h.readRows.mockResolvedValue([row]);
        h.listSets.mockResolvedValue([row]);
        h.findArtifact.mockResolvedValue(row);
        h.findSet.mockResolvedValue(row);
        h.embedRows.mockResolvedValue([row]);
    });

    it.each(cases)(
        '%s: a player gets 403 and nothing is read',
        async (_n, get, url) => {
            asRole(CampaignRole.PLAYER);

            const res = await get(new Request(url), ctx as never);

            expect(res.status).toBe(403);
            expect(reads().filter((read) => read.mock.calls.length)).toEqual(
                []
            );
        }
    );

    it.each(cases)('%s: the DM reads it', async (_n, get, url) => {
        asRole(CampaignRole.DM);

        const res = await get(new Request(url), ctx as never);

        expect(res.status).toBe(200);
        expect(JSON.stringify(await res.json())).toContain('Secret');
    });
});
