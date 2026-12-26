import { describe, expect, it } from 'vitest';

import { mergeShow, mergeShowEvent } from '../merge-show';

import type { ShowState } from '@/types/media/show';

const st = (seq: number): ShowState => ({
    deckId: 'd1',
    deckTitle: 'Т',
    slide: null,
    nextImageUrl: null,
    audio: null,
    seq,
});

describe('mergeShow', () => {
    it('бере новіший за seq, старіший і null ігнорує', () => {
        const cached = st(5);

        expect(mergeShow(cached, st(6))).toEqual(st(6));
        expect(mergeShow(cached, st(4))).toBe(cached);
        expect(mergeShow(cached, st(5))).toBe(cached);
        expect(mergeShow(cached, null)).toBe(cached);
        expect(mergeShow(null, st(1))).toEqual(st(1));
    });
});

describe('mergeShowEvent', () => {
    const withSlide = (seq: number): ShowState => ({
        ...st(seq),
        slide: { id: 'slide-0001', imageUrl: 'https://a/1.webp' },
    });

    const delta = { type: 'inkClear' as const };

    it('applies a full state only when newer', () => {
        expect(mergeShowEvent(st(1), { campaignId: 'c', seq: 2, show: st(2) })).toEqual({
            kind: 'apply',
            show: st(2),
        });
        expect(mergeShowEvent(st(2), { campaignId: 'c', seq: 2, show: st(2) })).toEqual({
            kind: 'skip',
        });
    });

    it('applies a delta on a matching base', () => {
        const out = mergeShowEvent(withSlide(5), { campaignId: 'c', seq: 6, baseSeq: 5, delta });

        expect(out.kind).toBe('apply');
        expect(out.kind === 'apply' && out.show.seq).toBe(6);
    });

    it('refetches on a gap and skips stale deltas', () => {
        expect(mergeShowEvent(withSlide(5), { campaignId: 'c', seq: 8, baseSeq: 7, delta })).toEqual({
            kind: 'refetch',
        });
        expect(mergeShowEvent(null, { campaignId: 'c', seq: 8, baseSeq: 7, delta })).toEqual({
            kind: 'refetch',
        });
        expect(mergeShowEvent(withSlide(6), { campaignId: 'c', seq: 6, baseSeq: 5, delta })).toEqual({
            kind: 'skip',
        });
    });

    it('a newer signal refetches, an old one is skipped', () => {
        expect(mergeShowEvent(st(5), { campaignId: 'c', seq: 6 })).toEqual({ kind: 'refetch' });
        expect(mergeShowEvent(st(5), { campaignId: 'c', seq: 5 })).toEqual({ kind: 'skip' });
        expect(mergeShowEvent(null, { campaignId: 'c', seq: 0 })).toEqual({ kind: 'refetch' });
    });
});

describe('mergeShowEvent: the next picture, which events do not carry', () => {
    const at = (seq: number, id: string, next: string | null) => ({
        ...st(seq),
        slide: { id },
        nextImageUrl: next,
    });

    it('stays while the slide stays', () => {
        expect(
            mergeShowEvent(at(1, 'a', 'n.webp'), {
                campaignId: 'c',
                seq: 2,
                show: at(2, 'a', null),
            })
        ).toEqual({ kind: 'apply', show: at(2, 'a', 'n.webp') });
    });

    it('is fetched again once a DM sees the slide change elsewhere', () => {
        expect(
            mergeShowEvent(at(1, 'a', 'n.webp'), {
                campaignId: 'c',
                seq: 2,
                show: at(2, 'b', null),
            })
        ).toEqual({ kind: 'refetch' });
    });
});
