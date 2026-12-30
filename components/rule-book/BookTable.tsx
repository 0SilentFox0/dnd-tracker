'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useTableScroll } from '@/lib/hooks/rule-book';

const SIDES = [
    { by: -1, label: 'tableBack', edge: 'atStart', Icon: ChevronLeft },
    { by: 1, label: 'tableForward', edge: 'atEnd', Icon: ChevronRight },
] as const;

/** On a phone a wide table scrolls sideways: the bar under it tells that there is more */
export function BookTable({ rows }: { rows: ReactNode }) {
    const t = useTranslations('ruleBook.screen');

    const { ref, seen, actions } = useTableScroll();

    const [back, forward] = SIDES.map(({ by, label, edge, Icon }) => (
        <Button
            key={label}
            type="button"
            variant="ghost"
            size="icon"
            className="rb-table-step"
            aria-label={t(label)}
            disabled={seen[edge]}
            onClick={() => actions.scroll(by)}
        >
            <Icon aria-hidden />
        </Button>
    ));

    return (
        <div
            className="rb-table-frame"
            data-more={seen.hidden && !seen.atEnd ? '' : undefined}
        >
            <div ref={ref} className="rb-table" onScroll={actions.sync}>
                <table>
                    <tbody>{rows}</tbody>
                </table>
            </div>
            <div className="rb-table-bar">
                {seen.hidden && (
                    <>
                        {back}
                        <span className="rb-table-track" aria-hidden>
                            <span
                                style={{
                                    left: `${seen.start * 100}%`,
                                    width: `${seen.size * 100}%`,
                                }}
                            />
                        </span>
                        {forward}
                    </>
                )}
            </div>
        </div>
    );
}
