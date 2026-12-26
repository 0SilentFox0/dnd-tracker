'use client';

import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import type { HudBlockId } from '@/types/battle/interface';

export function ActionOrder({ editor }: { editor: LayoutEditorOf<HudBlockId> }) {
    const t = useTranslations('battleInterface.editor');

    const actions = useTranslations('battle.actions');

    const order = editor.draft.actions;

    // the label of `channel` belongs to the rule system
    const labelOf = (id: string) =>
        id === 'channel' ? t('channel') : actions(id as 'attack');

    const swap = (from: number, to: number) => {
        const next = [...order];

        [next[from], next[to]] = [next[to], next[from]];
        editor.edit.order(next);
    };

    return (
        <section aria-label={t('actionOrder')} className="ds-panel space-y-2 p-4">
            <h2 className="hud-label">{t('actionOrder')}</h2>
            <ol className="space-y-1">
                {order.map((id, i) => (
                    <li
                        key={id}
                        data-action={id}
                        className="ds-inset flex items-center gap-2 px-3 py-1 text-sm"
                    >
                        <span className="w-5 text-hud-faint tabular-nums">
                            {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                            {labelOf(id)}
                        </span>
                        <HudIconButton
                            title={t('moveUp', { name: labelOf(id) })}
                            disabled={i === 0}
                            onClick={() => swap(i, i - 1)}
                        >
                            <ArrowUp className="size-4" aria-hidden />
                        </HudIconButton>
                        <HudIconButton
                            title={t('moveDown', { name: labelOf(id) })}
                            disabled={i === order.length - 1}
                            onClick={() => swap(i, i + 1)}
                        >
                            <ArrowDown className="size-4" aria-hidden />
                        </HudIconButton>
                    </li>
                ))}
            </ol>
        </section>
    );
}
