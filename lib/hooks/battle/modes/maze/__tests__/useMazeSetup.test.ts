// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMazeSetup } from '../useMazeSetup';

import { DEFAULT_MAP_BACKGROUND } from '@/lib/constants/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const MAP = { cols: 12, rows: 8, background: DEFAULT_MAP_BACKGROUND } as BattleMapConfig;

describe('useMazeSetup', () => {
    it('regenerates with the new size', () => {
        const onChange = vi.fn();

        const { result } = renderHook(() => useMazeSetup({ map: MAP, onChange }));

        act(() => result.current.setForm((f) => ({ ...f, size: 10 })));
        act(() => result.current.generate());

        expect(onChange.mock.calls[0][0]).toMatchObject({ cols: 10, rows: 10 });
    });
});
