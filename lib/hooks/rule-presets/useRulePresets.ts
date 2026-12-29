'use client';

import { useEffect, useState } from 'react';

import { initialRules } from '@/lib/utils/rules/initial-rules';
import {
    offeredPresets,
    type RulePresetId,
} from '@/lib/utils/rules/presets/catalog';
import { parseRules } from '@/lib/utils/rules/schema';
import { preloadSystem } from '@/lib/utils/rules/systems/composition/preload';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';

/** Presets of a system that has no campaign yet; undefined until its rules are loaded */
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
                presets: offeredPresets(parseRules(initialRules(system))).map(
                    (p) => p.id
                ),
            });
        });

        return () => {
            live = false;
        };
    }, [systemKey]);

    return loaded?.key === systemKey ? loaded?.presets : undefined;
}
