import { createElement } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';

import {
    db,
    jsonRequest,
    type Row,
    served,
    type StoredForm,
    writeRow,
} from './harness';

import { PUT as goalsRoute } from '@/app/api/campaigns/[id]/characters/[characterId]/goals/route';
import { saveDeckHandler } from '@/app/api/campaigns/[id]/decks/deck-handlers';
import {
    updateScenarioMetaHandler,
} from '@/app/api/campaigns/[id]/scenario/[pageId]/page-handlers';
import { usePageSaving } from '@/components/scenario/editor/inspector/usePageSaving';
import { LEGEND_KINDS } from '@/lib/constants/campaign/scenario';
import { useGoalEditor } from '@/lib/hooks/characters/editor/useGoalEditor';
import { ConfirmContext } from '@/lib/hooks/common';
import { createFormCarry, usePageForm } from '@/lib/hooks/scenario/editor/usePageForm';
import { useDeckDraft } from '@/lib/hooks/show/deck-editor/useDeckDraft';
import { useSlideForm } from '@/lib/hooks/show/slides/useSlideForm';
import { parseGoals } from '@/lib/schemas/characters/goals';
import { saveQuestHandler } from '@/lib/server/quests/handlers';
import { readQuests } from '@/lib/server/quests/store';
import { toPage } from '@/lib/server/scenario/page-store';
import { toSlideDeck } from '@/lib/server/show/deck-store';
import { changedFields } from '@/lib/utils/common/records/changed-fields';
import {
    questInputOf,
} from '@/lib/utils/quests/quest-input';

export const metaSent: unknown[] = [];

const at = new Date('2026-01-02T10:00:00.000Z');

const slide = {
    id: 'slide-001',
    title: 'Gate',
    caption: 'The gate',
    notes: 'Open slowly',
    imageUrl: 'https://cdn.test/gate.webp',
    trackId: 't1',
    audience: ['h1'],
    hidden: true,
    fit: 'cover',
    focus: { x: 0.2, y: 0.3 },
    kenBurns: 'in',
    captionStyle: { pos: 'top', align: 'end', scrim: false },
};

const deck: Row = {
    id: 'd1',
    campaignId: 'c1',
    title: 'Arrival',
    scenarioPageId: 'p1',
    slides: [
        slide,
        { id: 'slide-002', kind: 'text', text: 'Night falls' },
        { id: 'slide-003', imageUrl: 'https://cdn.test/bare.webp' },
    ],
    updatedAt: at,
};

/** Opens every slide in its form, applies it, and saves the deck as the editor does */
async function saveDeckDraft(row: Row, edit?: boolean) {
    const server = toSlideDeck(row as never);

    const { result } = renderHook(() => {
        const draft = useDeckDraft(server);

        const forms = server.slides.map((s, i) =>
            // the list of slides is fixed for the life of the case
             
            useSlideForm(draft.draft.slides[i] ?? s, false, draft.dispatch)
        );

        return { draft, forms };
    });

    if (edit)
        await act(async () => result.current.forms[0].set({ caption: 'New' }));

    for (let i = 0; i < server.slides.length; i++)
        await act(async () => result.current.forms[i].submit());

    const body = {
        ...result.current.draft.draft,
        expectedUpdatedAt: server.updatedAt,
    };

    cleanup();

    return [body];
}

const deckForm: StoredForm = {
    name: 'slide deck',
    endpoints: ['campaigns/[id]/decks/[deckId] PUT'],
    rows: {
        rich: deck,
        old: {
            ...deck,
            scenarioPageId: null,
            slides: [
                { id: 'slide-001', imageUrl: 'https://cdn.test/gate.webp' },
                { id: 'slide-002', kind: 'text', text: 'Old' },
            ],
        },
        'one value of a gone release': {
            ...deck,
            slides: [{ ...slide, kenBurns: 'spin' }],
        },
    },
    readAs: (row) => ({
        ...row,
        slides: (row.slides as Row[]).map(({ kenBurns, ...s }) =>
            kenBurns === 'spin' || kenBurns === undefined
                ? s
                : { ...s, kenBurns }
        ),
    }),
    save: saveDeckDraft,
    store: (row, body) =>
        served(row, () =>
            saveDeckHandler(jsonRequest(body), 'c1', 'd1')
        ),
    edit: (row) => ({
        slides: (row.slides as Row[]).map((s, i) =>
            i === 0 ? { ...s, caption: 'New' } : s
        ),
    }),
};

const content = {
    legend: [{ kind: LEGEND_KINDS[0], label: 'Clue', color: '#ff0000' }],
    sections: [{ id: 's1', title: 'Start', played: false, rows: [] }],
};

const page: Row = {
    id: 'p1',
    campaignId: 'c1',
    kind: 'scene',
    title: 'The bridge',
    subtitle: 'At night',
    arc: 'Act 1',
    status: 'ready',
    sortOrder: 4,
    characterId: null,
    version: 7,
    playedAt: null,
    updatedAt: at,
    createdAt: at,
    content,
};

const hero: Row = {
    ...page,
    kind: 'hero',
    arc: null,
    subtitle: null,
    status: 'draft',
    characterId: 'h1',
    content: { legend: [], sections: [] },
};

async function savePage(row: Row, edit?: boolean) {
    metaSent.length = 0;

    const view = toPage(row as never);

    const draft = {
        content: view.content,
        flush: async () => true,
        hold: async (_: boolean, run: () => Promise<unknown>) => run(),
        setContent: () => {},
    };

    const carry = createFormCarry();

    const { result } = renderHook(() => {
        const form = usePageForm(view, view.content.legend, carry);

        return {
            form,
            saving: usePageSaving('c1', view, draft as never, form),
        };
    });

    if (edit)
        await act(async () => result.current.form.set('title', 'The ford'));

    await act(() => result.current.saving.save());
    cleanup();

    return [...metaSent];
}

const pageForm: StoredForm = {
    name: 'scenario page properties',
    endpoints: ['campaigns/[id]/scenario/[pageId] PATCH'],
    rows: {
        rich: page,
        hero,
        old: { ...page, subtitle: null, arc: null },
    },
    save: savePage,
    store: async (row, body) => {
        const stored = await served(row, () =>
            updateScenarioMetaHandler(jsonRequest(body), 'c1', 'p1')
        );

        // the search text is derived from the content on every write
        const { searchText: _, ...rest } = stored;

        return rest;
    },
    edit: () => ({ title: 'The ford' }),
};

const quest: Row = {
    id: 'q1',
    campaignId: 'c1',
    title: 'Find the heir',
    description: 'Long story',
    kind: 'side',
    status: 'failed',
    visible: true,
    notes: 'DM only',
    reward: '100 gp',
    markerId: 'm1',
    marker: { id: 'm1', mapId: 'map1', name: 'Keep' },
    tracking: [],
    objectives: [
        {
            id: 'o1',
            title: 'Ask around',
            completed: true,
            failed: false,
            visible: true,
            sortOrder: 0,
        },
        {
            id: 'o2',
            title: 'Cross the river',
            completed: false,
            failed: true,
            visible: false,
            sortOrder: 1,
        },
    ],
};

/** The editor shows objectives without their ids: the server writes them anew */
const objectivesOf = (row: Row) => ({
    ...row,
    objectives: (row.objectives as Row[]).map(
        ({ id: _, ...objective }) => objective
    ),
});

/** As QuestEditor submits an existing quest: nothing changed = no request */
async function saveQuest(row: Row, edit?: boolean) {
    db.row = row;

    const [view] = (
        await readQuests('c1', { userId: 'dm', isDM: true })
    ).items;

    const seed = questInputOf(view);

    const body = changedFields(seed, {
        ...seed,
        ...(edit && { reward: '200 gp' }),
    });

    return Object.keys(body).length ? [body] : [];
}

const questForm: StoredForm = {
    name: 'quest',
    endpoints: ['campaigns/[id]/quests/[questId] PUT'],
    rows: {
        rich: objectivesOf(quest),
        old: objectivesOf({
            ...quest,
            description: '',
            markerId: null,
            marker: null,
            objectives: [],
        }),
    },
    save: saveQuest,
    store: async (row, body) => {
        const stored = await served(row, () =>
            saveQuestHandler(jsonRequest(body), 'c1', 'q1')
        );

        const written = stored.objectives as { create?: Row[] };

        return written.create
            ? writeRow(stored, { objectives: written.create })
            : stored;
    },
    edit: () => ({ reward: '200 gp' }),
};

export const goalsSent: unknown[] = [];

const goals = [
    {
        id: 'g1',
        text: 'Find the heir',
        title: 'Oath',
        kind: 'main',
        status: 'failed',
        author: 'dm',
    },
    { id: 'g2', text: 'Repay a debt', status: 'active', author: 'player' },
];

/** Opens the first goal in the editor and confirms it, as the story tab does */
async function saveGoals(row: Row, edit?: boolean) {
    goalsSent.length = 0;

    const stored = parseGoals(row.goals);

    const { result } = renderHook(
        () =>
            useGoalEditor({
                campaignId: 'c1',
                characterId: 'h1',
                sheet: {
                    story: { goals: stored },
                    viewer: { isDM: true },
                } as never,
            }),
        {
            wrapper: ({ children }) =>
                createElement(
                    ConfirmContext.Provider,
                    { value: async () => true },
                    children
                ),
        }
    );

    const [first] = stored;

    await act(async () =>
        result.current.setDraft({
            id: first.id,
            title: first.title ?? '',
            text: edit ? 'Find the lost heir' : first.text,
        })
    );
    await act(() => result.current.commit());
    cleanup();

    return [...goalsSent];
}

const goalsForm: StoredForm = {
    name: 'hero goals',
    endpoints: ['campaigns/[id]/characters/[characterId]/goals PUT'],
    rows: {
        rich: { id: 'h1', campaignId: 'c1', controlledBy: 'dm', goals },
        old: {
            id: 'h1',
            campaignId: 'c1',
            controlledBy: 'dm',
            goals: [goals[1]],
        },
        'one value of a gone release': {
            id: 'h1',
            campaignId: 'c1',
            controlledBy: 'dm',
            goals: [{ ...goals[0], kind: 'gone' }, goals[1]],
        },
    },
    readAs: (row) => ({
        ...row,
        goals: (row.goals as Row[]).map(({ kind, ...g }) =>
            kind === 'gone' ? g : { ...g, ...(kind !== undefined && { kind }) }
        ),
    }),
    save: saveGoals,
    store: (row, body) =>
        served(row, () =>
            goalsRoute(jsonRequest(body, 'PUT'), {
                params: Promise.resolve({ id: 'c1', characterId: 'h1' }),
            })
        ),
    edit: (row) => ({
        goals: (row.goals as Row[]).map((g, i) =>
            i === 0 ? { ...g, text: 'Find the lost heir' } : g
        ),
    }),
};

export const STORY_FORMS = [deckForm, pageForm, questForm, goalsForm];
