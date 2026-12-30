'use client';

import {
    type CSSProperties,
    type KeyboardEvent,
    memo,
    useLayoutEffect,
    useRef,
} from 'react';
import { useTranslations } from 'next-intl';
import { closestCenter, DndContext } from '@dnd-kit/core';
import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { SectionIcon } from '@/components/scenario/chips/SectionIcon';
import { type OutlineItem, useSectionSort } from '@/lib/hooks/scenario';
import { sectionNumber } from '@/lib/utils/scenario/numbering';

type ItemProps = {
    section: OutlineItem;
    number: string | null;
    active: boolean;
    onPick: (id: string) => void;
    onStep: (id: string, dir: -1 | 1) => void;
};

function Item({ section: s, number, active, onPick, onStep }: ItemProps) {
    const t = useTranslations('scenario.editor');

    const { listeners, attributes, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: s.id });

    const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
        if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            e.preventDefault();
            onStep(s.id, e.key === 'ArrowUp' ? -1 : 1);

            return;
        }

        listeners?.onKeyDown?.(e);
    };

    const style: CSSProperties = {
        // a vertical list: sideways drift only clips the item
        transform: CSS.Translate.toString(transform && { ...transform, x: 0 }),
        transition,
    };

    return (
        <li
            ref={setNodeRef}
            style={style}
            data-dragging={isDragging || undefined}
        >
            <HudButton
                {...listeners}
                aria-describedby={attributes['aria-describedby']}
                data-sec={s.id}
                aria-current={active ? 'location' : undefined}
                className="sd-sec"
                onKeyDown={onKeyDown}
                onClick={() => onPick(s.id)}
            >
                {number && <span className="n">{number}</span>}
                <SectionIcon name={s.icon} className="ic" />
                <span className="tt">{s.title || t('newSection')}</span>
            </HudButton>
        </li>
    );
}

/** Memoized: the drag context and its items must not render on every keystroke. */
export const SectionStructure = memo(function SectionStructure({
    sections,
    order,
    activeId,
    on,
}: {
    sections: OutlineItem[];
    order: number | null;
    activeId: string | null;
    on: {
        pick: (id: string) => void;
        move: (id: string, index: number) => void;
        add: () => void;
    };
}) {
    const t = useTranslations('scenarioDesk');

    const sortTexts = useTranslations('scenarioDesk.sections.sort');

    const ids = sections.map((s) => s.id);

    const sort = useSectionSort(ids, on.move, sortTexts);

    const root = useRef<HTMLElement>(null);

    const refocus = useRef<string | null>(null);

    // reordering moves the DOM node, which drops focus
    useLayoutEffect(() => {
        const id = refocus.current;

        if (!id) return;

        refocus.current = null;
        root.current?.querySelector<HTMLElement>(`[data-sec="${id}"]`)?.focus();
    }, [sections]);

    const step = (id: string, dir: -1 | 1) => {
        const to = ids.indexOf(id) + dir;

        if (to < 0 || to >= ids.length) return;

        refocus.current = id;
        on.move(id, to);
    };

    return (
        <>
            <nav ref={root} aria-label={t('sections.nav')}>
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
                        <ul className="sd-secs">
                            {sections.map((s, i) => (
                                <Item
                                    key={s.id}
                                    section={s}
                                    number={
                                        order === null
                                            ? null
                                            : sectionNumber(order, i)
                                    }
                                    active={activeId === s.id}
                                    onPick={on.pick}
                                    onStep={step}
                                />
                            ))}
                        </ul>
                    </SortableContext>
                </DndContext>
            </nav>
            <HudButton type="button" className="sd-addline" onClick={on.add}>
                <Plus className="size-4" aria-hidden />
                {t('scenes.addSection')}
            </HudButton>
        </>
    );
});
