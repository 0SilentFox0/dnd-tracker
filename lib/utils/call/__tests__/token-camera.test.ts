// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

import { buildCameraFeeds, type CameraFeedCache } from '../camera-feeds';
import { pickCameraTokens, tokenCameraUserId } from '../token-camera';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { CallCameraFeeds } from '@/types/media/call';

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

const NO_DM = { dmUserId: null };

const unit = (id: string, controlledBy?: string): BattleParticipant => {
    const h = hero(id);

    h.basicInfo.sourceType = 'unit';
    h.basicInfo.controlledBy = controlledBy as string;

    return h;
};

describe('tokenCameraUserId', () => {
    it('maps a hero to its controlling user', () => {
        expect(tokenCameraUserId(hero('h1', 'u7'), NO_DM)).toBe('u7');
    });

    it('maps DM-controlled heroes to the DM feed, always', () => {
        const dm = { dmUserId: 'dm-1' };

        expect(tokenCameraUserId(hero('d', 'dm-1'), dm)).toBe('dm-1');
        expect(tokenCameraUserId(hero('d', 'dm'), dm)).toBe('dm-1');
        expect(tokenCameraUserId(hero('d', 'dm'), NO_DM)).toBeNull();
        expect(tokenCameraUserId(hero('p', 'u1'), dm)).toBe('u1');
    });

    it('maps a DM unit to the DM feed only on its turn', () => {
        const on = { dmUserId: 'dm-1', activeId: 'g1' };

        expect(tokenCameraUserId(unit('g1'), on)).toBe('dm-1');
        expect(tokenCameraUserId(unit('g1', 'dm'), on)).toBe('dm-1');
        expect(tokenCameraUserId(unit('g1'), { dmUserId: 'dm-1' })).toBeNull();
        expect(
            tokenCameraUserId(unit('g1'), { dmUserId: 'dm-1', activeId: 'x' })
        ).toBeNull();
    });

    it('never maps a unit owned by a player', () => {
        expect(
            tokenCameraUserId(unit('g1', 'u1'), {
                dmUserId: 'dm-1',
                activeId: 'g1',
            })
        ).toBeNull();
    });

    it('skips summons, also on their turn', () => {
        const h = hero('s1');

        h.battleData.summonedBy = 'h1';
        expect(tokenCameraUserId(h, NO_DM)).toBeNull();

        const u = unit('s2');

        u.battleData.summonedBy = 'h1';
        expect(
            tokenCameraUserId(u, { dmUserId: 'dm-1', activeId: 's2' })
        ).toBeNull();
    });

    it('skips charmed heroes and units', () => {
        const charm = {
            charmOrigin: { side: 'ally', controlledBy: 'u1' },
        } as unknown as ActiveEffect;

        const h = hero('c1');

        h.battleData.activeEffects = [charm];
        expect(tokenCameraUserId(h, NO_DM)).toBeNull();

        const u = unit('c2');

        u.battleData.activeEffects = [charm];
        expect(
            tokenCameraUserId(u, { dmUserId: 'dm-1', activeId: 'c2' })
        ).toBeNull();
    });

    it('gives several heroes of one user the same user id', () => {
        expect(tokenCameraUserId(hero('a'), NO_DM)).toBe(
            tokenCameraUserId(hero('b'), NO_DM)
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

    it('DM hero gets the DM feed; DM unit only on its turn', () => {
        const candidates = [
            { participant: hero('d', 'dm-1'), portraitPx: 80 },
            { participant: unit('g1'), portraitPx: 80 },
            { participant: unit('g2'), portraitPx: 80 },
        ];

        const at = (activeId: string | null) => [
            ...pickCameraTokens(candidates, feeds('dm-1'), {
                dmUserId: 'dm-1',
                activeId,
            }).keys(),
        ];

        expect(at(null)).toEqual(['d']);
        expect(at('g2')).toEqual(['d', 'g2']);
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
