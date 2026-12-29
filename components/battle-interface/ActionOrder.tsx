'use client';

import { useTranslations } from 'next-intl';
import { closestCenter, DndContext } from '@dnd-kit/core';
import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, RotateCcw } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { actionIcon, type ActionIconKey } from '@/components/hud/icons/battle';
import { Button } from '@/components/ui/button';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { useSectionSort } from '@/lib/hooks/scenario';
import { cn } from '@/lib/utils';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { HudBlockId } from '@/types/battle/interface';

function Row({
    id,
    name,
    number,
}: {
    id: string;
    name: string;
    number: number;
}) {
    const t = useTranslations('interfaceEditor.editor');

    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    const Icon = actionIcon[id as ActionIconKey];

    return (
        <li
            ref={setNodeRef}
            data-action={id}
            style={{
                transform: CSS.Translate.toString(
                    transform && { ...transform, x: 0 }
                ),
                transition,
            }}
            className={cn(
                'ds-inset flex min-h-9 items-center gap-2 pr-3 text-sm',
                isDragging && 'relative z-10 border border-hud-accent'
            )}
        >
            {/* only the grip holds a touch back from scrolling the page */}
            <HudButton
                ref={setActivatorNodeRef}
                {...attributes}
                {...listeners}
                aria-label={t('reorder', { name })}
                className="ie-grip flex shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-hud-muted"
            >
                <GripVertical className="size-4" aria-hidden />
            </HudButton>
            <Icon className="size-5 shrink-0 text-hud-accent-fg" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <span className="text-hud-faint tabular-nums">{number}</span>
        </li>
    );
}

export function ActionOrder({ editor }: { editor: LayoutEditorOf<HudBlockId> }) {
    const t = useTranslations('interfaceEditor.editor');

    const sortTexts = useTranslations('interfaceEditor.editor.sort');

    const actions = useTranslations('battle.actions');

    const order = editor.draft.actions;

    const standard = editor.def.actions ?? [];

    const isStandard = jsonEqual(order, standard);

    // the label of `channel` belongs to the rule system
    const labelOf = (id: string) =>
        id === 'channel' ? t('channel') : actions(id as 'attack');

    const sort = useSectionSort(
        [...order],
        (id, index) => {
            const next = order.filter((other) => other !== id);

            next.splice(index, 0, id);
            editor.edit.order(next);
        },
        sortTexts
    );

    return (
        <section aria-label={t('actionOrder')} className="ds-panel space-y-2 p-3">
            <h2 className="hud-label">{t('actionOrder')}</h2>
            <DndContext
                sensors={sort.sensors}
                collisionDetection={closestCenter}
                onDragEnd={sort.onDragEnd}
                accessibility={sort.accessibility}
            >
                <SortableContext
                    items={[...order]}
                    strategy={verticalListSortingStrategy}
                >
                    <ol className="space-y-1">
                        {order.map((id, i) => (
                            <Row
                                key={id}
                                id={id}
                                name={labelOf(id)}
                                number={i + 1}
                            />
                        ))}
                    </ol>
                </SortableContext>
            </DndContext>
            <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={isStandard}
                onClick={() => editor.edit.order([...standard])}
            >
                <RotateCcw aria-hidden />
                {t('defaultOrder')}
            </Button>
            {isStandard && (
                <p className="text-sm text-hud-muted">{t('orderIsDefault')}</p>
            )}
        </section>
    );
}
