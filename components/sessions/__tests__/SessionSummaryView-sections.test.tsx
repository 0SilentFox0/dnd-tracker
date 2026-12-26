// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SessionSummaryView } from '../SessionSummaryView';

import type { SessionSummary } from '@/types/campaign/sessions';

afterEach(cleanup);

const summary: SessionSummary = {
    v: 1,
    durationMin: 90,
    headline: {
        battles: 2,
        victories: 1,
        downed: 3,
        crits: 4,
        levelUps: 5,
        loot: 9,
        legs: 9,
        questsCompleted: 6,
        scenes: 9,
    },
    battles: {
        items: [
            {
                id: 'b1',
                name: 'Bridge',
                outcome: 'defeat',
                rounds: 7,
                downed: ['Ann', 'Bob'],
                crits: 2,
            },
            {
                id: 'b2',
                name: 'Gate',
                outcome: 'victory',
                rounds: 1,
                downed: [],
                crits: 0,
            },
        ],
        more: 3,
    },
    heroes: {
        items: [
            {
                characterId: 'h1',
                name: 'Ann',
                levelUps: 1,
                logKeys: [
                    { key: 'log.a', params: { n: 1 } },
                    { key: 'log.a', params: { n: 1 } },
                ],
                loot: [
                    { name: 'Rope', qty: 2 },
                    { name: 'Rope', qty: 2 },
                    { name: 'Ring', qty: 1 },
                ],
            },
            {
                characterId: 'h2',
                name: 'Bob',
                levelUps: 0,
                logKeys: [],
                loot: [],
            },
        ],
        more: 1,
    },
    travel: { legs: 2, rests: 0, places: ['Inn', 'Mill'] },
    quests: {
        items: [
            {
                id: 'q1',
                title: 'Open plot',
                completed: true,
                objectivesDone: [
                    { title: 'Seen', dmOnly: false },
                    { title: 'Unseen', dmOnly: true },
                ],
                dmOnly: false,
            },
            {
                id: 'q2',
                title: 'Secret plot',
                completed: false,
                objectivesDone: [{ title: 'Buried', dmOnly: true }],
                dmOnly: true,
            },
        ],
        more: 0,
    },
    scenes: {
        items: [
            { id: 's1', title: 'Tavern', chapters: ['One', 'Two'] },
            { id: 's2', title: 'Road', chapters: [] },
        ],
        more: 0,
    },
    ai: { text: 'Once upon a time', model: 'm', at: '' },
};

const view = (retell?: { run: () => void; pending: boolean }) =>
    render(
        <SessionSummaryView
            detail={{
                id: 's1',
                name: 'Session 1',
                startedAt: '2026-12-17T10:00:00Z',
                endedAt: null,
                endReason: null,
                summary,
            }}
            retell={retell}
        />
    );

const d = (key: string) => `session.detail.${key}`;

describe('SessionSummaryView sections', () => {
    it('lists the headline numbers in order', () => {
        const { container } = view();

        expect(
            [...container.querySelectorAll('dl > div')].map(
                (el) => el.textContent
            )
        ).toEqual([
            'session.card.battles2',
            'session.card.victories1',
            'session.card.downed3',
            'session.card.crits4',
            'session.card.levelUps5',
            'session.card.quests6',
        ]);
    });

    it('writes every section, line by line', () => {
        const { container } = view();

        const sections = [...container.querySelectorAll('section')]
            .slice(1)
            .map((el) =>
                [...el.children]
                    .flatMap((block) =>
                        block.tagName === 'UL' ? [...block.children] : [block]
                    )
                    .map((line) => line.textContent)
            );

        expect(sections).toEqual([
            [
                d('sections.battles'),
                `Bridge${d('outcome.defeat')}${d('battleLine')} {"rounds":7}${d('battleCrits')} {"count":2} · session.card.downed: Ann, Bob`,
                `Gate${d('outcome.victory')}${d('battleLine')} {"rounds":1}`,
                `${d('more')} {"count":3}`,
            ],
            [
                d('sections.heroes'),
                `Ann${d('levelUps')} {"count":1}log.a {"n":1}log.a {"n":1}`,
                'Bob',
                `${d('more')} {"count":1}`,
            ],
            [
                d('sections.loot'),
                'Rope ×2 · Ann',
                'Rope ×2 · Ann',
                'Ring · Ann',
            ],
            [
                d('sections.travel'),
                `${d('legs')} {"count":2} · ${d('rests')} {"count":0}`,
                'Inn → Mill',
            ],
            [
                d('sections.quests'),
                `Open plot${d('questCompleted')}SeenUnseen (${d('dmOnly')})`,
                `Secret plot${d('questProgress')}${d('dmOnly')}Buried`,
            ],
            [d('sections.scenes'), 'Tavern · One, Two', 'Road'],
            [d('sections.ai'), 'Once upon a time'],
        ]);
    });

    it('marks a defeat', () => {
        view();

        expect(screen.getByText(d('outcome.defeat')).dataset.tone).toBe(
            'danger'
        );
        expect(screen.getByText(d('outcome.victory')).dataset.tone).toBe(
            'meta'
        );
    });

    it('retells on demand and waits while it is pending', () => {
        const run = vi.fn();

        view({ run, pending: false });
        fireEvent.click(screen.getByRole('button', { name: d('retell') }));
        expect(run).toHaveBeenCalledTimes(1);

        cleanup();
        view({ run, pending: true });
        expect(
            screen.getByRole('button', { name: d('retelling') })
        ).toBeDisabled();
    });
});
