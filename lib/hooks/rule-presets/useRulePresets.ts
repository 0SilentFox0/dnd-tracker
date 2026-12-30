'use client';

import { useEffect, useState } from 'react';

import type { RulePresetId } from '@/lib/utils/rules/presets/ids';
import { offeredPresetIds } from '@/lib/utils/rules/presets/offered';
import { preloadSystem } from '@/lib/utils/rules/systems/composition/preload';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';

/** Presets of a system that has no campaign yet; undefined until its system is loaded */
export function useRulePresets(
    systemKey: string | undefined
): RulePresetId[] | undefined {
    const [loaded, setLoaded] = useState<{
        key: string;
        presets: RulePresetId[];
    }>();

    useEffect(() => {
        if (!systemKey) return;

        let live = true;

        const system = { key: systemKey };

        void preloadSystem(system).then(() => {
            if (!live || !isInstalled(system)) return;

            setLoaded({
                key: systemKey,
                presets: offeredPresetIds({ system }),
            });
        });

        return () => {
            live = false;
        };
    }, [systemKey]);

    return loaded?.key === systemKey ? loaded?.presets : undefined;
}
