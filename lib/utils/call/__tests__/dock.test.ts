import { describe, expect, it } from 'vitest';

import { pickSpeaker, resolveDockMode } from '../dock';

describe('resolveDockMode', () => {
    it.each([
        ['page', 'collapsed'],
        ['battle', 'speaker'],
        ['showConsole', 'strip'],
        ['showStage', 'speaker'],
        ['none', 'collapsed'],
    ] as const)('defaults %s to %s', (variant, mode) => {
        expect(resolveDockMode(variant, {}, false)).toBe(mode);
    });

    it('a stored choice wins on desktop', () => {
        expect(resolveDockMode('page', { page: 'strip' }, false)).toBe('strip');
        expect(resolveDockMode('battle', { battle: 'collapsed' }, false)).toBe(
            'collapsed'
        );
    });

    it('phones are always collapsed', () => {
        expect(resolveDockMode('battle', { battle: 'strip' }, true)).toBe(
            'collapsed'
        );
    });
});

describe('pickSpeaker', () => {
    const list = [
        { id: 'a', lastSpokeAt: 1_000 },
        { id: 'b', lastSpokeAt: 5_000 },
        { id: 'c', lastSpokeAt: 0 },
    ];

    it('picks the most recent speaker', () => {
        expect(pickSpeaker(list, 6_000, 3_000)?.id).toBe('b');
    });

    it('fades after the window and ignores people who never spoke', () => {
        expect(pickSpeaker(list, 8_000, 3_000)?.id).toBe('b');
        expect(pickSpeaker(list, 8_001, 3_000)).toBeNull();
        expect(pickSpeaker([{ id: 'c', lastSpokeAt: 0 }], 10, 3_000)).toBeNull();
    });
});
