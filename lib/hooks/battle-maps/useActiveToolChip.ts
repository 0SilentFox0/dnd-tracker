'use client';

import { useTranslations } from 'next-intl';

import type { BattleMapEditor } from '@/lib/hooks/battles';
import { useDamageTypeOptions } from '@/lib/hooks/systems';

export function useActiveToolChip(editor: BattleMapEditor) {
    const t = useTranslations('battleSetup.map');

    const damageTypes = useDamageTypeOptions();

    const { tool } = editor.state;

    const { brush, actions } = editor;

    const element = damageTypes.find((o) => o.value === brush.damageType);

    const detail =
        tool === 'hazard' && brush.dice.trim()
            ? [brush.dice.trim(), element?.label].filter(Boolean).join(' ')
            : undefined;

    return {
        tool: tool ? { label: t(`tools.${tool}`), detail } : null,
        onClear: () => actions.setTool(null),
        onEscape: () => {
            if (!tool) return false;

            actions.setTool(null);

            return true;
        },
    };
}
