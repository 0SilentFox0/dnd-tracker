// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

import { buildCameraFeeds, type CameraFeedCache } from '../camera-feeds';
import { pickCameraTokens, tokenCameraUserId } from '../token-camera';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { CallCameraFeeds } from '@/types/call';

const hero = (id: string, userId = 'u1'): BattleParticipant => {
    const b = createMockParticipant();

    return { ...b, basicInfo: { ...b.basicInfo, id, controlledBy: userId } };
};

const feeds = (...users: string[]): CallCameraFeeds =>
    new Map(
        users.map((u) => [
            u,
            { attach: () => () => {}, mirrored: false, isDM: false },
        ])
    );

describe('tokenCameraUserId', () => {
    it('maps a hero to its controlling user', () => {
        expect(tokenCameraUserId(hero('h1', 'u7'), null)).toBe('u7');
    });

    it('never maps units (DM or ally)', () => {
        const h = hero('g1', 'dm');

        h.basicInfo.sourceType = 'unit';
        expect(tokenCameraUserId(h, null)).toBeNull();
    });

    it('skips heroes controlled by the DM user or the DM sentinel', () => {
        expect(tokenCameraUserId(hero('d', 'dm-1'), 'dm-1')).toBeNull();
        expect(tokenCameraUserId(hero('d', 'dm'), null)).toBeNull();
        expect(tokenCameraUserId(hero('p', 'u1'), 'dm-1')).toBe('u1');
    });

    it('skips summons', () => {
        const h = hero('s1');

        h.battleData.summonedBy = 'h1';
        expect(tokenCameraUserId(h, null)).toBeNull();
    });

    it('skips charmed heroes', () => {
        const h = hero('c1');

        h.battleData.activeEffects = [
            {
                charmOrigin: { side: 'ally', controlledBy: 'u1' },
            } as unknown as ActiveEffect,
        ];
        expect(tokenCameraUserId(h, null)).toBeNull();
    });

    it('gives several heroes of one user the same user id', () => {
        expect(tokenCameraUserId(hero('a'), null)).toBe(
            tokenCameraUserId(hero('b'), null)
        );
    });
});

describe('pickCameraTokens', () => {
    it('both heroes of one user get the feed', () => {
        const picked = pickCameraTokens(
            [
                { participant: hero('a'), portraitPx: 60 },
                { participant: hero('b'), portraitPx: 60 },
            ],
            feeds('u1'),
            { dmUserId: null }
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
            feeds('u1'),
            { dmUserId: null }
        );

        expect([...picked.keys()]).toEqual(['ok']);
    });

    it('keeps at most 6, biggest first, deterministic on ties', () => {
        const candidates = Array.from({ length: 9 }, (_, i) => ({
            participant: hero(`h${i}`),
            portraitPx: i === 8 ? 100 : 50,
        }));

        const picked = [
            ...pickCameraTokens(candidates, feeds('u1'), {
                dmUserId: null,
            }).keys(),
        ];

        expect(picked).toEqual(['h8', 'h0', 'h1', 'h2', 'h3', 'h4']);
        expect([
            ...pickCameraTokens([...candidates].reverse(), feeds('u1'), {
                dmUserId: null,
            }).keys(),
        ]).toEqual(picked);
    });

    it('returns nothing without feeds', () => {
        expect(
            pickCameraTokens(
                [{ participant: hero('a'), portraitPx: 80 }],
                feeds(),
                { dmUserId: null }
            ).size
        ).toBe(0);
    });
});

describe('pickCameraTokens hysteresis', () => {
    const one = (px: number, previous?: Set<string>) =>
        pickCameraTokens(
            [{ participant: hero('a'), portraitPx: px }],
            feeds('u1'),
            {
                dmUserId: null,
                previous,
            }
        ).size;

    it('turns on at 40 but off only below 34', () => {
        expect(one(37)).toBe(0);
        expect(one(37, new Set(['a']))).toBe(1);
        expect(one(33, new Set(['a']))).toBe(0);
    });

    it('a hero controlled by the DM user gets no camera', () => {
        const picked = pickCameraTokens(
            [{ participant: hero('d', 'dm-1'), portraitPx: 80 }],
            feeds('dm-1'),
            { dmUserId: 'dm-1' }
        );

        expect(picked.size).toBe(0);
    });
});

describe('buildCameraFeeds', () => {
    const track = () => ({ attach: vi.fn(), detach: vi.fn() });

    it('skips muted, unsubscribed and trackless sources; mirrors local', () => {
        const t = track();

        const built = buildCameraFeeds([
            {
                identity: 'me',
                isLocal: true,
                isDM: false,
                muted: false,
                subscribed: true,
                track: t,
            },
            {
                identity: 'm',
                isLocal: false,
                isDM: false,
                muted: true,
                subscribed: true,
                track: track(),
            },
            {
                identity: 'u',
                isLocal: false,
                isDM: false,
                muted: false,
                subscribed: false,
                track: track(),
            },
            {
                identity: 'n',
                isLocal: false,
                isDM: false,
                muted: false,
                subscribed: true,
                track: null,
            },
        ]);

        expect([...built.keys()]).toEqual(['me']);
        expect(built.get('me')?.mirrored).toBe(true);

        const el = document.createElement('video');

        built.get('me')?.attach(el)();
        expect(t.attach).toHaveBeenCalledWith(el);
        expect(t.detach).toHaveBeenCalledWith(el);
    });

    it('reuses the feed while the track is unchanged and renews it on a new track', () => {
        const cache: CameraFeedCache = new Map();

        const t = track();

        const src = (tr: ReturnType<typeof track>) => [
            {
                identity: 'u',
                isLocal: false,
                isDM: false,
                muted: false,
                subscribed: true,
                track: tr,
            },
        ];

        const a = buildCameraFeeds(src(t), cache).get('u');

        expect(buildCameraFeeds(src(t), cache).get('u')).toBe(a);
        expect(buildCameraFeeds(src(track()), cache).get('u')).not.toBe(a);
    });

    it('drops a muted feed from the cache so unmute attaches anew', () => {
        const cache: CameraFeedCache = new Map();

        const t = track();

        const base = {
            identity: 'u',
            isLocal: false,
            isDM: false,
            subscribed: true,
            track: t,
        };

        const a = buildCameraFeeds([{ ...base, muted: false }], cache).get('u');

        expect(buildCameraFeeds([{ ...base, muted: true }], cache).size).toBe(
            0
        );
        expect(
            buildCameraFeeds([{ ...base, muted: false }], cache).get('u')
        ).not.toBe(a);
    });
});
