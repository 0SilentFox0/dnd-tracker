// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

import { buildCameraFeeds } from '../camera-feeds';
import { pickCameraTokens, tokenCameraUserId } from '../token-camera';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { CallCameraFeeds } from '@/types/call';

const hero = (id: string, userId = 'u1'): BattleParticipant => {
    const b = createMockParticipant();

    return { ...b, basicInfo: { ...b.basicInfo, id, controlledBy: userId } };
};

const feeds = (...users: string[]): CallCameraFeeds =>
    new Map(users.map((u) => [u, { attach: () => () => {}, mirrored: false }]));

describe('tokenCameraUserId', () => {
    it('maps a hero to its controlling user', () => {
        expect(tokenCameraUserId(hero('h1', 'u7'))).toBe('u7');
    });

    it('never maps units (DM or ally)', () => {
        const h = hero('g1', 'dm');

        h.basicInfo.sourceType = 'unit';
        expect(tokenCameraUserId(h)).toBeNull();
    });

    it('skips summons', () => {
        const h = hero('s1');

        h.battleData.summonedBy = 'h1';
        expect(tokenCameraUserId(h)).toBeNull();
    });

    it('skips charmed heroes', () => {
        const h = hero('c1');

        h.battleData.activeEffects = [
            { charmOrigin: { side: 'ally', controlledBy: 'u1' } } as unknown as ActiveEffect,
        ];
        expect(tokenCameraUserId(h)).toBeNull();
    });

    it('gives several heroes of one user the same user id', () => {
        expect(tokenCameraUserId(hero('a'))).toBe(tokenCameraUserId(hero('b')));
    });
});

describe('pickCameraTokens', () => {
    it('both heroes of one user get the feed', () => {
        const picked = pickCameraTokens(
            [
                { participant: hero('a'), portraitPx: 60 },
                { participant: hero('b'), portraitPx: 60 },
            ],
            feeds('u1')
        );

        expect([...picked.keys()]).toEqual(['a', 'b']);
    });

    it('skips tokens under the size threshold and users without a feed', () => {
        const picked = pickCameraTokens(
            [
                { participant: hero('small'), portraitPx: 39 },
                { participant: hero('ok'), portraitPx: 40 },
                { participant: hero('none', 'u2'), portraitPx: 80 },
            ],
            feeds('u1')
        );

        expect([...picked.keys()]).toEqual(['ok']);
    });

    it('keeps at most 6, biggest first, deterministic on ties', () => {
        const candidates = Array.from({ length: 9 }, (_, i) => ({
            participant: hero(`h${i}`),
            portraitPx: i === 8 ? 100 : 50,
        }));

        const picked = [...pickCameraTokens(candidates, feeds('u1')).keys()];

        expect(picked).toEqual(['h8', 'h0', 'h1', 'h2', 'h3', 'h4']);
        expect([...pickCameraTokens([...candidates].reverse(), feeds('u1')).keys()]).toEqual(
            picked
        );
    });

    it('returns nothing without feeds', () => {
        expect(
            pickCameraTokens([{ participant: hero('a'), portraitPx: 80 }], feeds()).size
        ).toBe(0);
    });
});

describe('buildCameraFeeds', () => {
    const track = () => ({ attach: vi.fn(), detach: vi.fn() });

    it('skips muted, unsubscribed and trackless sources; mirrors local', () => {
        const t = track();

        const built = buildCameraFeeds([
            { identity: 'me', isLocal: true, muted: false, subscribed: true, track: t },
            { identity: 'm', isLocal: false, muted: true, subscribed: true, track: track() },
            { identity: 'u', isLocal: false, muted: false, subscribed: false, track: track() },
            { identity: 'n', isLocal: false, muted: false, subscribed: true, track: null },
        ]);

        expect([...built.keys()]).toEqual(['me']);
        expect(built.get('me')?.mirrored).toBe(true);

        const el = document.createElement('video');

        built.get('me')?.attach(el)();
        expect(t.attach).toHaveBeenCalledWith(el);
        expect(t.detach).toHaveBeenCalledWith(el);
    });
});
