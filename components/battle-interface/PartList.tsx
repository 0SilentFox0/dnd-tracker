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
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { EyeToggle } from '@/components/interface-editor/shell/EyeToggle';
import { Button } from '@/components/ui/button';
import { useSectionSort } from '@/lib/hooks/scenario';
import { cn } from '@/lib/utils';
import { movePart } from '@/lib/utils/common/hud-layout/parts';

export interface Part {
    id: string;
    name: string;
    icon: PaletteIcon;
    /** a part without it cannot be hidden in this list */
    eye?: { shown: boolean; reason?: string; toggle(): void };
}

function Row({ part, number }: { part: Part; number?: number }) {
    const t = useTranslations('interfaceEditor.editor');

    const { id, name, eye, icon: Icon } = part;

    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    return (
        <li
            ref={setNodeRef}
            data-part={id}
            style={{
                transform: CSS.Translate.toString(
                    transform && { ...transform, x: 0 }
                ),
                transition,
            }}
            className={cn(
                'ds-inset flex min-h-9 items-center gap-2 text-sm',
                eye ? 'pr-1' : 'pr-3',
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
            <span
                className={cn(
                    'min-w-0 flex-1 truncate',
                    eye && !eye.shown && 'text-hud-faint'
                )}
            >
                {name}
            </span>
            {number !== undefined && (
                <span className="text-hud-faint tabular-nums">{number}</span>
            )}
            {eye && (
                <EyeToggle
                    shown={eye.shown}
                    label={t('showPart', { name })}
                    reason={eye.reason}
                    onClick={() => !eye.reason && eye.toggle()}
                />
            )}
        </li>
    );
}

/** The parts of one block: dragged into order, closed by the eye */
export function PartList({
    title,
    parts,
    numbered,
    onOrder,
    reset,
}: {
    title: string;
    parts: Part[];
    numbered?: boolean;
    onOrder(ids: string[]): void;
    /** back to the default content */
    reset: { done: boolean; run(): void };
}) {
    const t = useTranslations('interfaceEditor.editor');

    const sortTexts = useTranslations('interfaceEditor.editor.sort');

    const ids = parts.map((part) => part.id);

    const sort = useSectionSort(
        ids,
        (id, index) => onOrder(movePart(ids, id, ids[index])),
        sortTexts
    );

    return (
        <section aria-label={title} className="ds-panel space-y-2 p-3">
            <h2 className="hud-label">{title}</h2>
            <DndContext
                sensors={sort.sensors}
                collisionDetection={closestCenter}
                onDragEnd={sort.onDragEnd}
                accessibility={sort.accessibility}
            >
                <SortableContext
                    items={ids}
                    strategy={verticalListSortingStrategy}
                >
                    <ol className="space-y-1">
                        {parts.map((part, i) => (
                            <Row
                                key={part.id}
                                part={part}
                                number={numbered ? i + 1 : undefined}
                            />
                        ))}
                    </ol>
                </SortableContext>
            </DndContext>
            <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={reset.done}
                onClick={reset.run}
            >
                <RotateCcw aria-hidden />
                {t('defaultContent')}
            </Button>
            {reset.done && (
                <p className="text-sm text-hud-muted">
                    {t('contentIsDefault')}
                </p>
            )}
        </section>
    );
}
