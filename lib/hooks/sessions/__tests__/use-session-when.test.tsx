// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSessionWhen } from '../use-session-when';

vi.mock('next-intl', () => ({
    useLocale: () => 'en',
    useTranslations: () => (key: string, v: Record<string, number>) =>
        `${key}:${v.hours ?? ''}:${v.minutes}`,
}));

const start = '2026-12-17T10:00:00Z';

describe('useSessionWhen', () => {
    it('formats hours and minutes, dated by the start', () => {
        const { result } = renderHook(() =>
            useSessionWhen(start, '2026-12-18T00:30:00Z')
        );

        expect(result.current.duration).toBe('duration:14:30');
        expect(result.current.date).toContain('17');
    });

    it('uses minutes only under an hour and can date by the end', () => {
        const { result } = renderHook(() =>
            useSessionWhen(start, '2026-12-18T00:30:00Z', 'end')
        );

        expect(result.current.date).toContain('18');

        const short = renderHook(() =>
            useSessionWhen(start, '2026-12-17T10:20:00Z')
        );

        expect(short.result.current.duration).toBe('durationMinutes::20');
    });

    it('has no duration for an open session', () => {
        const { result } = renderHook(() => useSessionWhen(start, null));

        expect(result.current.duration).toBeNull();
    });
});
