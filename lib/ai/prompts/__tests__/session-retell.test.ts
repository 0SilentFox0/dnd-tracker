import { describe, expect, it } from 'vitest';

import { buildRetellPrompt } from '../session-retell';

import type { SessionSummary } from '@/types/campaign/sessions';

const summary = {
    v: 1,
    durationMin: 90,
    headline: {},
    battles: {
        items: [
            {
                id: 'b1',
                name: 'Goblin ambush',
                outcome: 'victory',
                rounds: 4,
                downed: ['Ayla'],
                crits: 2,
            },
        ],
        more: 0,
    },
    heroes: {
        items: [
            {
                characterId: 'c1',
                name: 'Ayla',
                levelUps: 1,
                logKeys: [{ key: 'log.x', params: { n: 2 } }],
                loot: [{ name: 'Sword', qty: 1 }],
            },
        ],
        more: 0,
    },
    travel: { legs: 2, rests: 1, places: ['Town', 'Cave'] },
    quests: {
        items: [
            {
                id: 'q1',
                title: 'Secret',
                completed: true,
                objectivesDone: [],
                dmOnly: true,
            },
        ],
        more: 0,
    },
    scenes: { items: [], more: 0 },
    ai: { text: 'OLD RETELLING', model: 'm', at: 'x' },
} as unknown as SessionSummary;

describe('buildRetellPrompt', () => {
    const prompt = buildRetellPrompt({
        summary,
        instructions: 'Epic tone',
        language: 'English',
        translate: (key, params) => `${key}:${params?.n}`,
    });

    it('contains only summary facts and DM instructions', () => {
        expect(prompt).toContain('Goblin ambush');
        expect(prompt).toContain('log.x:2');
        expect(prompt).toContain('Epic tone');
        expect(prompt).toContain('Write in English');
        expect(prompt).toContain('(DM only)');
        expect(prompt).not.toContain('D&D');
    });

    it('marks a hidden objective of a visible quest individually', () => {
        const mixed = buildRetellPrompt({
            summary: {
                ...summary,
                quests: {
                    items: [
                        {
                            id: 'q2',
                            title: 'Open',
                            completed: true,
                            objectivesDone: [
                                { title: 'Shown', dmOnly: false },
                                { title: 'Hidden', dmOnly: true },
                            ],
                            dmOnly: false,
                        },
                    ],
                    more: 0,
                },
            },
            instructions: null,
            language: 'English',
            translate: (k) => k,
        });

        expect(mixed).toContain('done: Shown; (DM only) Hidden');
        expect(mixed).not.toContain('Quest "Open" (DM only)');
    });

    it('drops the previous retelling and raw log fields', () => {
        expect(prompt).not.toContain('OLD RETELLING');
        expect(prompt).not.toContain('details');
        expect(prompt).not.toContain('resultText');
    });

    it('omits the instructions block when none are set', () => {
        const bare = buildRetellPrompt({
            summary,
            instructions: null,
            language: 'English',
            translate: (k) => k,
        });

        expect(bare).not.toContain('Campaign instructions');
    });
});
