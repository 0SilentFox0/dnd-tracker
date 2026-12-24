// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useGrantForm } from '@/systems/wfrp/hooks/corruption/useGrantForm';
import { useOpenSections } from '@/systems/wfrp/ui/battle/momentum/useOpenSections';

describe('useGrantForm', () => {
    it('starts in exposure mode with defaults when exposure is available', () => {
        const { result } = renderHook(() => useGrantForm(true));

        expect(result.current.exposureMode).toBe(true);
        expect(result.current.valid).toBe(false);
        expect(result.current.form).toMatchObject({
            manual: false,
            degree: 'minor',
            skill: 'endurance',
            points: '1',
            reason: '',
            attempted: false,
            pointsValid: true,
        });
    });

    it('needs a reason to be valid, and builds the exposure body trimmed', () => {
        const { result } = renderHook(() => useGrantForm(true));

        act(() => result.current.form.setReason('  swamp  '));
        act(() => result.current.form.setDegree('major'));

        expect(result.current.valid).toBe(true);
        expect(result.current.body).toEqual({
            exposure: { degree: 'major', skill: 'endurance' },
            reason: 'swamp',
        });
    });

    it('manual mode grants points instead', () => {
        const { result } = renderHook(() => useGrantForm(true));

        act(() => {
            result.current.form.setManual(true);
            result.current.form.setPoints('3');
            result.current.form.setReason('taint');
        });

        expect(result.current.exposureMode).toBe(false);
        expect(result.current.body).toEqual({ points: 3, reason: 'taint' });
        expect(result.current.valid).toBe(true);
    });

    it('without exposure support only points count', () => {
        const { result } = renderHook(() => useGrantForm(false));

        expect(result.current.exposureMode).toBe(false);

        act(() => result.current.form.setReason('x'));

        expect(result.current.valid).toBe(true);
    });

    it.each(['', '  ', '0', '-1', '2.5', 'abc', '11'])(
        'rejects points %j',
        (points) => {
            const { result } = renderHook(() => useGrantForm(false));

            act(() => {
                result.current.form.setPoints(points);
                result.current.form.setReason('x');
            });

            expect(result.current.form.pointsValid).toBe(false);
            expect(result.current.valid).toBe(false);
        }
    );

    it('accepts the bounds 1 and 10', () => {
        const { result } = renderHook(() => useGrantForm(false));

        for (const p of ['1', '10']) {
            act(() => result.current.form.setPoints(p));

            expect(result.current.form.pointsValid).toBe(true);
        }
    });

    it('markAttempted and resetFields round-trip', () => {
        const { result } = renderHook(() => useGrantForm(true));

        act(() => {
            result.current.form.setManual(true);
            result.current.form.setPoints('7');
            result.current.form.setReason('r');
            result.current.form.setSkill('cool' as never);
            result.current.markAttempted();
        });

        expect(result.current.form.attempted).toBe(true);

        act(() => result.current.resetFields());

        expect(result.current.form).toMatchObject({
            manual: false,
            points: '1',
            reason: '',
            degree: 'minor',
            skill: 'endurance',
            attempted: false,
        });
    });
});

describe('useOpenSections', () => {
    it('starts with everything closed', () => {
        const { result } = renderHook(() => useOpenSections<'a' | 'b'>());

        expect(result.current.isOpen('a')).toBe(false);
        expect(result.current.isOpen('b')).toBe(false);
    });

    it('toggle opens and closes one section independently', () => {
        const { result } = renderHook(() => useOpenSections<'a' | 'b'>());

        act(() => result.current.toggle('a')());

        expect(result.current.isOpen('a')).toBe(true);
        expect(result.current.isOpen('b')).toBe(false);

        act(() => result.current.toggle('b')());
        act(() => result.current.toggle('a')());

        expect(result.current.isOpen('a')).toBe(false);
        expect(result.current.isOpen('b')).toBe(true);
    });

    it('close shuts a section and ignores one that is already closed', () => {
        const { result } = renderHook(() => useOpenSections<'a' | 'b'>());

        act(() => result.current.toggle('a')());
        act(() => result.current.close('a'));
        act(() => result.current.close('b'));

        expect(result.current.isOpen('a')).toBe(false);
        expect(result.current.isOpen('b')).toBe(false);
    });
});
