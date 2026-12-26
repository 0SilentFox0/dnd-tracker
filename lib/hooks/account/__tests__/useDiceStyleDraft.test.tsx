// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CLASSIC_DICE_STYLE, DICE_PRESETS } from '@/lib/constants/media/dice-style';
import { useDiceStyleDraft } from '@/lib/hooks/account/useDiceStyleDraft';

describe('useDiceStyleDraft', () => {
    it('pickPreset applies the preset', () => {
        const { result } = renderHook(() => useDiceStyleDraft(CLASSIC_DICE_STYLE));

        act(() => result.current.actions.pickPreset('bone'));

        expect(result.current.draft.preset).toBe('bone');
        expect(result.current.draft.faces).toEqual(DICE_PRESETS.bone.faces);
        expect(result.current.dirty).toBe(true);
    });

    it('a colour edit switches to custom and keeps other faces', () => {
        const { result } = renderHook(() => useDiceStyleDraft(CLASSIC_DICE_STYLE));

        act(() => result.current.actions.pickPreset('bone'));
        act(() => result.current.actions.setFace('20', '#000000'));

        expect(result.current.draft.preset).toBeNull();
        expect(result.current.draft.faces['20']).toBe('#000000');
        expect(result.current.draft.faces['6']).toBe(DICE_PRESETS.bone.faces['6']);
    });

    it('image opacity keeps the preset', () => {
        const { result } = renderHook(() => useDiceStyleDraft(CLASSIC_DICE_STYLE));

        act(() => result.current.actions.pickPreset('bone'));
        act(() => result.current.actions.setImageOpacity(0.5));

        expect(result.current.draft.preset).toBe('bone');
        expect(result.current.draft.imageOpacity).toBe(0.5);
    });

    it('reset(next) clears dirty', () => {
        const { result } = renderHook(() => useDiceStyleDraft(CLASSIC_DICE_STYLE));

        act(() => result.current.actions.setInk('#123456'));
        expect(result.current.dirty).toBe(true);

        act(() => result.current.actions.reset(result.current.draft));

        expect(result.current.dirty).toBe(false);
    });
});
