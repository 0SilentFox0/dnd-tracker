// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTrackPreview } from '../useTrackPreview';

import type { CampaignTrack } from '@/types/media/audio';

const audios: FakeAudio[] = [];

let nextPlay: Promise<void> | null = null;

class FakeAudio {
    src: string;
    duration = 100;
    currentTime = 25;
    pause = vi.fn();
    load = vi.fn();
    play = vi.fn(() => {
        const p = nextPlay ?? Promise.resolve();

        nextPlay = null;

        return p;
    });
    addEventListener = vi.fn();
    removeAttribute = vi.fn();

    constructor(src: string) {
        this.src = src;
        audios.push(this);
    }
}

const file = (id: string): CampaignTrack => ({
    id,
    title: id,
    kind: 'file',
    url: `https://s/${id}.mp3`,
    youtubeId: null,
    durationSec: 10,
    sortOrder: 0,
    createdAt: '',
    category: null,
    isFavorite: false,
});

beforeEach(() => {
    audios.length = 0;
    vi.stubGlobal('Audio', FakeAudio);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('useTrackPreview', () => {
    it('грає один трек: інший зупиняє попередній, повторний клік — стоп', () => {
        const { result } = renderHook(() => useTrackPreview());

        act(() => result.current.toggle(file('a')));
        expect(result.current.playingId).toBe('a');

        act(() => result.current.toggle(file('b')));
        expect(result.current.playingId).toBe('b');
        expect(audios[0].pause).toHaveBeenCalled();
        expect(audios).toHaveLength(2);

        act(() => result.current.toggle(file('b')));
        expect(result.current.playingId).toBeNull();
        expect(audios[1].pause).toHaveBeenCalled();
    });

    it('прогрес оновлюється за таймером', () => {
        vi.useFakeTimers();

        const { result } = renderHook(() => useTrackPreview());

        act(() => result.current.toggle(file('a')));
        act(() => void vi.advanceTimersByTime(600));
        expect(result.current.progress).toBe(0.25);
    });

    it('зупиняє звук при розмонтуванні', () => {
        const { result, unmount } = renderHook(() => useTrackPreview());

        act(() => result.current.toggle(file('a')));
        unmount();
        expect(audios[0].pause).toHaveBeenCalled();
    });

    it('перерваний play() попереднього треку не зупиняє наступний', async () => {
        let rejectFirst: (e: Error) => void = () => undefined;

        const { result } = renderHook(() => useTrackPreview());

        nextPlay = new Promise((_, reject) => (rejectFirst = reject));

        act(() => result.current.toggle(file('a')));
        act(() => result.current.toggle(file('b')));
        await act(async () => rejectFirst(new Error('AbortError')));

        expect(result.current.playingId).toBe('b');
        expect(result.current.failedId).toBeNull();
        expect(audios[1].pause).not.toHaveBeenCalled();
    });

    it('трек без джерела не стає активним', () => {
        const { result } = renderHook(() => useTrackPreview());

        act(() => result.current.toggle({ ...file('a'), url: null }));
        expect(result.current.playingId).toBeNull();
    });

    it('plays a Supabase track through the media host when configured', () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proj.supabase.co');
        vi.stubEnv('NEXT_PUBLIC_MEDIA_BASE_URL', 'https://media.example.dev');

        const { result } = renderHook(() => useTrackPreview());

        act(() =>
            result.current.toggle({
                ...file('a'),
                url: 'https://proj.supabase.co/storage/v1/object/public/battle-music/a.mp3',
            })
        );

        expect(audios[0].src).toBe(
            'https://media.example.dev/storage/v1/object/public/battle-music/a.mp3'
        );

        vi.unstubAllEnvs();
    });
});
