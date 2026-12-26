import { beforeEach, describe, expect, it, vi } from 'vitest';

import { scenarioDatabase } from '@/lib/server/assistant/__tests__/fixtures/scenario-db';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { saveScenarioContent } from '@/lib/server/scenario/action-service';
import { applyScenarioOps } from '@/lib/server/scenario/apply-ops';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { applyAiOps } from '@/lib/utils/scenario/ai/ai-ops';
import type { ScenarioAiOp } from '@/types/ai';
import type {
    RichDoc,
    ScenarioContent,
    ScenarioSection,
} from '@/types/campaign/scenario';

const h = vi.hoisted(() => ({
    prisma: {} as Record<string, unknown>,
    reveal: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('@/lib/server/acquaintances/reveal', () => ({
    notifyRevealForContentChange: h.reveal,
}));

const text = (value: string): RichDoc => ({
    type: 'doc',
    content: [
        { type: 'paragraph', content: [{ type: 'text', text: value }] },
    ],
});

const section = (
    id: string,
    title: string,
    played = false
): ScenarioSection => ({
    id,
    title,
    played,
    rows: [{ id: `${id}-row`, story: text(title), notes: text('secret') }],
});

const content = (): ScenarioContent => ({
    legend: [],
    sections: [section('gate', 'Gate', true), section('ball', 'Ball')],
});

const OPS: ScenarioAiOp[] = [
    {
        op: 'renameSection',
        sectionId: 'ball',
        title: 'Masquerade',
        before: { title: 'Ball' },
    },
    {
        op: 'addSection',
        afterSectionId: 'ball',
        section: section('crypt', 'Crypt'),
    },
];

function edited(): ScenarioContent {
    const applied = applyAiOps(content(), OPS);

    if (!applied.ok) throw new Error('fixture');

    return applied.content;
}

const byAssistant = () =>
    withCampaignRuntimeWrite('camp', (tx) =>
        applyScenarioOps(tx, {
            campaignId: 'camp',
            userId: 'dm',
            pageId: 'page',
            ops: OPS,
        })
    );

const byHand = () =>
    saveScenarioContent(sessionDmActor('camp', 'dm'), 'page', edited(), 3);

/** What a write leaves behind besides the page itself. */
async function tracesOf(write: () => Promise<unknown>, bound: boolean) {
    const base = scenarioDatabase();

    Object.assign(h.prisma, base.db);
    h.reveal.mockClear();
    base.insert('campaign', { id: 'camp', contentVersion: 1 });
    base.insert('scenarioPage', {
        id: 'page',
        campaignId: 'camp',
        title: 'Palace',
        content: content(),
    });

    if (bound)
        base.insert('compendiumEntry', {
            campaignId: 'camp',
            kind: 'scenarioPages',
            localId: 'page',
        });

    await write();

    expect(base.row('scenarioPage', 'page')).toMatchObject({
        version: 4,
        content: edited(),
    });

    return {
        contentVersion: base.row('campaign', 'camp').contentVersion,
        rawWrites: base.executed,
        reveal: h.reveal.mock.calls,
    };
}

describe('applyScenarioOps', () => {
    beforeEach(() => vi.clearAllMocks());

    it.each([
        ['bound to a compendium', true, 2],
        ['of the campaign itself', false, 1],
    ])('a page %s: same traces as a normal save', async (_n, bound, version) => {
        const traces = await tracesOf(byAssistant, bound);

        expect(traces).toMatchObject({
            contentVersion: version,
            // page facts, then the freshness of the summary
            rawWrites: [
                ['camp', 4, expect.any(String), 'page'],
                [4, 'page', expect.any(String), 4],
            ],
            reveal: [['camp', 'page', content(), edited()]],
        });
        expect(await tracesOf(byHand, bound)).toEqual(traces);
    });
});
