'use client';

import { useTranslations } from 'next-intl';

import { PartList } from './PartList';

import { actionIcon, type ActionIconKey } from '@/components/hud/icons/battle';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { HudBlockId } from '@/types/battle/interface';

export function ActionOrder({ editor }: { editor: LayoutEditorOf<HudBlockId> }) {
    const t = useTranslations('interfaceEditor.editor');

    const actions = useTranslations('battle.actions');

    const order = editor.draft.actions;

    const standard = editor.def.actions ?? [];

    // the label of `channel` belongs to the rule system
    const labelOf = (id: string) =>
        id === 'channel' ? t('channel') : actions(id as 'attack');

    return (
        <PartList
            title={t('actionOrder')}
            numbered
            parts={order.map((id) => ({
                id,
                name: labelOf(id),
                icon: actionIcon[id as ActionIconKey],
            }))}
            onOrder={editor.edit.order}
            reset={{
                done: jsonEqual(order, standard),
                run: () => editor.edit.order([...standard]),
            }}
        />
    );
}
