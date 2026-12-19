'use client';

import type { ReactNode } from 'react';

import { Disclosure } from '@/components/ui/disclosure';
import type { ItemSection } from '@/lib/hooks/common';

interface GroupedPaletteProps<T, G extends string> {
    sections: ItemSection<T, G>[];
    labelOf: (id: G) => string;
    renderItems: (items: T[]) => ReactNode;
    /** Shown in the header of a collapsed group (e.g. a few mini previews). */
    renderPreview?: (items: T[]) => ReactNode;
}

export function GroupedPalette<T, G extends string>({
    sections,
    labelOf,
    renderItems,
    renderPreview,
}: GroupedPaletteProps<T, G>) {
    return (
        <div className="space-y-1">
            {sections.map(({ id, items, open, onOpenChange }) => (
                <Disclosure
                    key={id}
                    open={open}
                    onOpenChange={onOpenChange}
                    triggerClassName="py-1.5 text-xs font-medium text-hud-muted"
                    contentClassName="pb-2"
                    summary={
                        <>
                            <span>{labelOf(id)}</span>
                            {!open && renderPreview?.(items)}
                            <span className="text-hud-faint">{items.length}</span>
                        </>
                    }
                >
                    {renderItems(items)}
                </Disclosure>
            ))}
        </div>
    );
}
