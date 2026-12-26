// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowStage } from '../ShowStage';

import { createEphemeralInkStore } from '@/lib/hooks/show/live/ephemeral-ink-store';
import type { ShowState } from '@/types/media/show';

vi.mock('next/image', () => ({ default: () => null }));

vi.mock('@/components/show/face/show-stage.css', () => ({}));

vi.mock('@/components/show/face/SlideFace', () => ({
    SlideFace: (p: { slide: { id: string }; live?: unknown }) => (
        <i data-slide={p.slide.id} data-live={p.live ? 'yes' : 'no'} />
    ),
}));

vi.mock('@/components/show/face/SlideCaption', () => ({
    SlideCaption: () => null,
}));

vi.mock('@/components/show/puzzle/PuzzleStage', () => ({
    PuzzleStage: () => null,
}));

vi.mock('@/components/show/world/ShowWorldStage', () => ({
    ShowWorldStage: () => null,
}));

afterEach(cleanup);

const showOf = (id: string, seq: number): ShowState =>
    ({
        deckId: 'd',
        deckTitle: 't',
        slide: { id, imageUrl: `/${id}.png` },
        nextImageUrl: null,
        audio: null,
        seq,
    }) as ShowState;

describe('ShowStage live', () => {
    it('live reaches only the top layer during a crossfade', () => {
        const live = { stored: [], ink: createEphemeralInkStore(), strike: null };

        const { container, rerender } = render(
            <ShowStage show={showOf('slide-aaaa', 1)} campaignId="c" live={live} />
        );

        rerender(
            <ShowStage show={showOf('slide-bbbb', 2)} campaignId="c" live={live} />
        );

        const faces = container.querySelectorAll('[data-slide]');

        expect(faces).toHaveLength(2);
        expect(
            container.querySelector('[data-slide="slide-bbbb"]')?.getAttribute('data-live')
        ).toBe('yes');
        expect(
            container.querySelector('[data-slide="slide-aaaa"]')?.getAttribute('data-live')
        ).toBe('no');
    });
});
