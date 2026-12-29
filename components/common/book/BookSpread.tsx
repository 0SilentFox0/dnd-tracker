'use client';

import type { ReactNode, RefObject } from 'react';

import './book.css';
import { Button } from '@/components/ui/button';
import { useBookSwipe } from '@/lib/hooks/common';

type Side = 'left' | 'right' | 'single';

const DIRECTIONS = ['back', 'forward'] as const;

const CLASPS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

function Clasp({ at }: { at: string }) {
    return (
        <svg
            className="book-clasp"
            data-at={at}
            viewBox="0 0 32 32"
            aria-hidden
        >
            <path d="M0 0H32C30 5 22 4 17 7 12 9 9 12 7 17 4 22 5 30 0 32Z" />
            <circle cx="7" cy="7" r="2.2" />
        </svg>
    );
}

function Corner({ at }: { at: string }) {
    return (
        <svg
            className="book-corner"
            data-at={at}
            viewBox="0 0 48 48"
            aria-hidden
        >
            <path d="M2 46V12C2 6 6 2 12 2H46" />
            <path d="M7 34V14C7 10 10 7 14 7H34" />
            <path d="M12 12c8 0 12 3 12 9-5 1-8-1-8-5 0 6-2 9-4 14 0-8-2-13 0-18Z" />
        </svg>
    );
}

function Page(props: { side: Side; number?: ReactNode; children: ReactNode }) {
    const { side, number, children } = props;

    return (
        <section
            className="book-page hud-book"
            data-book-page={side}
            data-side={side}
        >
            {side !== 'right' && (
                <>
                    <Corner at="top-left" />
                    <Corner at="bottom-left" />
                </>
            )}
            {side !== 'left' && (
                <>
                    <Corner at="top-right" />
                    <Corner at="bottom-right" />
                </>
            )}
            <div className="book-page-body">{children}</div>
            {number !== undefined && (
                <footer className="book-page-number">{number}</footer>
            )}
        </section>
    );
}

export function BookSpread(props: {
    bookRef: RefObject<HTMLDivElement | null>;
    left: ReactNode;
    /** Absent: one page. */
    right?: ReactNode;
    numbers?: { left?: ReactNode; right?: ReactNode };
    /** A direction without a handler has no edge. */
    turning?: {
        back?: () => void;
        forward?: () => void;
        labels: { back: string; forward: string };
    };
    className?: string;
}) {
    const { bookRef, left, right, numbers, turning, className } = props;

    const single = right === undefined;

    const swipe = useBookSwipe({
        back: turning?.back,
        forward: turning?.forward,
    });

    return (
        <div
            className={className ? `book-shell ${className}` : 'book-shell'}
            data-pages={single ? 'one' : 'two'}
            {...swipe}
        >
            {CLASPS.map((at) => (
                <Clasp key={at} at={at} />
            ))}
            <div
                ref={bookRef}
                className="book-spread"
                data-pages={single ? 'one' : 'two'}
            >
                {(single ? ['right'] : ['left', 'right']).map((side) => (
                    <span
                        key={side}
                        className="book-stack"
                        data-at={side}
                        aria-hidden
                    />
                ))}
                <Page side={single ? 'single' : 'left'} number={numbers?.left}>
                    {left}
                </Page>
                {!single && (
                    <Page side="right" number={numbers?.right}>
                        {right}
                    </Page>
                )}
                <div
                    className="book-overlay"
                    data-book-overlay
                    aria-hidden
                    inert
                />
            </div>
            {DIRECTIONS.map(
                (direction) =>
                    turning?.[direction] && (
                        <Button
                            key={direction}
                            type="button"
                            variant="ghost"
                            className="book-edge"
                            data-direction={direction}
                            aria-label={turning.labels[direction]}
                            onClick={turning[direction]}
                        />
                    )
            )}
        </div>
    );
}
