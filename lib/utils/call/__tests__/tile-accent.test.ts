import { describe, expect, it } from 'vitest';

import { isDmMetadata } from '../camera-feeds';
import {
    buildUserAccents,
    characterAccent,
    DM_ACCENT,
    NO_ACCENT,
    tileAccent,
} from '../tile-accent';

import { raceColorAt } from '@/lib/constants/content/race-colors';

const hero = (over: Record<string, unknown>) => ({
    id: 'c1',
    type: 'player' as const,
    controlledBy: 'u1',
    class: 'Wizard',
    race: 'Elf',
    ...over,
});

describe('characterAccent', () => {
    it('uses the class, in English or Ukrainian', () => {
        const a = characterAccent({ class: 'Wizard', race: 'Elf' });

        expect(a.source).toBe('class');
        expect(characterAccent({ class: 'Маг', race: 'Orc' })).toEqual(a);
        expect(characterAccent({ class: 'Fighter', race: 'Elf' }).color).not.toBe(
            a.color
        );
    });

    it('falls back to the race for an unknown class', () => {
        const a = characterAccent({ class: 'Homebrew', race: 'Elf' });

        expect(a.source).toBe('race');
        expect(a.color).toBe(characterAccent({ class: '', race: 'elf' }).color);
        expect(a.color).toMatch(/^#/);
        expect(raceColorAt(0)).toMatch(/^#/);
    });

    it('is neutral without class and race', () => {
        expect(characterAccent({ class: '', race: ' ' })).toEqual(NO_ACCENT);
    });
});

describe('buildUserAccents', () => {
    it('maps controlledBy to the accent and prefers player over npc hero', () => {
        const map = buildUserAccents([
            hero({ id: 'n', type: 'npc_hero', class: 'Fighter' }),
            hero({ id: 'p', class: 'Wizard' }),
            hero({ id: 'x', controlledBy: 'u2', class: 'Bard' }),
        ]);

        expect(map.get('u1')).toEqual(
            characterAccent({ class: 'Wizard', race: 'Elf' })
        );
        expect(map.get('u2')?.source).toBe('class');
        expect(map.size).toBe(2);
    });

    it('breaks ties by the lowest id', () => {
        const map = buildUserAccents([
            hero({ id: 'b', class: 'Fighter' }),
            hero({ id: 'a', class: 'Bard' }),
        ]);

        expect(map.get('u1')).toEqual(
            characterAccent({ class: 'Bard', race: 'Elf' })
        );
    });

    it('skips characters nobody controls', () => {
        expect(buildUserAccents([hero({ controlledBy: '' })]).size).toBe(0);
    });
});

describe('tileAccent', () => {
    const accents = buildUserAccents([hero({})]);

    it('DM is gold, a known player gets the hero accent, others are neutral', () => {
        expect(tileAccent(accents, { id: 'u1', isDM: true })).toBe(DM_ACCENT);
        expect(tileAccent(accents, { id: 'u1', isDM: false }).source).toBe(
            'class'
        );
        expect(tileAccent(accents, { id: 'zzz', isDM: false })).toBe(NO_ACCENT);
    });
});

describe('isDmMetadata', () => {
    it('reads the role and tolerates bad json', () => {
        expect(isDmMetadata('{"role":"dm"}')).toBe(true);
        expect(isDmMetadata('{"role":"player"}')).toBe(false);
        expect(isDmMetadata('nope')).toBe(false);
        expect(isDmMetadata(undefined)).toBe(false);
    });
});
