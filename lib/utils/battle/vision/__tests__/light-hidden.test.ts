import { describe, expect, it } from 'vitest';

import { lightHiddenIds } from '../light-hidden';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { MapLight } from '@/types/battle-grid';

const darkvision = resolved({
    trigger: { event: 'passive' },
    effects: [{ kind: 'flag', flag: 'sense', sense: 'darkvision', range: 60 } as never],
});

const lamp: MapLight = {
    x: 5,
    y: 0,
    radius: 3,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
};

const dark = testMap(30, 30, { ambientLight: 'darkness' });

const hero = placed('hero', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

const foe = placed('foe', { at: { x: 5, y: 0 } });

describe('lightHiddenIds', () => {
    it('is empty on a bright map', () => {
        expect(lightHiddenIds(testMap(30), [hero, foe], [hero]).size).toBe(0);
    });

    it('hides a distant enemy in the dark', () => {
        expect([...lightHiddenIds(dark, [hero, foe], [hero])]).toEqual(['foe']);
    });

    it('shows the enemy under a lamp', () => {
        expect(lightHiddenIds({ ...dark, lights: [lamp] }, [hero, foe], [hero]).size).toBe(0);
    });

    it('shows the enemy when any viewer has darkvision', () => {
        const seer = placed('seer', {
            side: ParticipantSide.ALLY,
            at: { x: 1, y: 0 },
            abilities: [darkvision],
        });

        expect(lightHiddenIds(dark, [hero, seer, foe], [hero, seer]).size).toBe(0);
    });

    it('never hides allies or the viewers themselves', () => {
        const ally = placed('ally', { side: ParticipantSide.ALLY, at: { x: 9, y: 0 } });

        expect(lightHiddenIds(dark, [hero, ally], [hero]).size).toBe(0);
    });

    it('leaves visibility to an active map mode', () => {
        const maze = { ...dark, maze: { walls: [], exit: null, difficulty: 'easy' } } as never;

        expect(lightHiddenIds(maze, [hero, foe], [hero]).size).toBe(0);
    });

    it('hides nothing without viewers (DM view) or when no viewer has a position', () => {
        expect(lightHiddenIds(dark, [hero, foe], []).size).toBe(0);
        expect(lightHiddenIds(dark, [hero, foe], [placed('lost', { side: ParticipantSide.ALLY })]).size).toBe(0);
    });

    it('ignores participants without a position and a missing map', () => {
        expect(lightHiddenIds(dark, [hero, placed('off')], [hero]).size).toBe(0);
        expect(lightHiddenIds(null, [hero, foe], [hero]).size).toBe(0);
    });
});
