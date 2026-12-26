'use client';

import { useCallback, useEffect } from 'react';

import { useBattleSceneChrome } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { isActionResult } from '@/lib/utils/battle/view';

export const ACTION_RESULT_MS = 4_000;

export function useActionResult() {
    const {
        result: { fx, show },
    } = useBattleSceneChrome();

    const action = isActionResult(fx) ? fx : null;

    useEffect(() => {
        if (!action) return;

        const id = setTimeout(() => show(null), ACTION_RESULT_MS);

        return () => clearTimeout(id);
    }, [action, show]);

    const close = useCallback(() => show(null), [show]);

    return { fx: action, close };
}
