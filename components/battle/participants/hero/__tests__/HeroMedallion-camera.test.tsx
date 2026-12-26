// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HeroMedallion } from '../HeroMedallion';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { CallCameraFeed } from '@/types/media/call';

const m = vi.hoisted(() => ({ feeds: vi.fn(), portrait: vi.fn() }));

vi.mock('@/lib/hooks/call', () => ({
    useTokenCameraFeeds: (c: unknown) => m.feeds(c),
}));
vi.mock('@/lib/hooks/battle', () => ({
    useBattleSceneData: () => ({ select: vi.fn() }),
    useBattleRules: () => ({ hpLabel: { prefix: '' }, levels: false }),
}));
vi.mock('@/components/battle/hud', () => ({
    FittedHpFigure: () => null,
    ZoomablePortrait: (p: unknown) => {
        m.portrait(p);

        return null;
    },
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('HeroMedallion camera', () => {
    it('offers the hero portrait as a camera candidate and forwards its feed', () => {
        const hero = createMockParticipant();

        const feed: CallCameraFeed = {
            attach: () => () => {},
            mirrored: true,
            isDM: false,
        };

        m.feeds.mockReturnValue(new Map([[hero.basicInfo.id, feed]]));

        render(<HeroMedallion hero={hero} small={false} />);

        expect(m.feeds).toHaveBeenCalledWith([
            { participant: hero, portraitPx: 128 },
        ]);
        expect(m.portrait.mock.calls[0][0].camera).toBe(feed);
    });

    it('keeps the avatar when there is no feed', () => {
        m.feeds.mockReturnValue(new Map());

        render(<HeroMedallion hero={createMockParticipant()} small />);

        expect(m.portrait.mock.calls[0][0].camera).toBeUndefined();
    });
});
