import type { ReactNode, RefObject } from 'react';

import './book.css';

type Side = 'left' | 'right' | 'single';

const LEAVES = [1, 2, 3];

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

function Page(props: { side: Side; number?: number; children: ReactNode }) {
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
    numbers?: { left?: number; right?: number };
    className?: string;
}) {
    const { bookRef, left, right, numbers, className } = props;

    const single = right === undefined;

    return (
        <div className={className ? `book-shell ${className}` : 'book-shell'}>
            <div
                ref={bookRef}
                className="book-spread"
                data-pages={single ? 'one' : 'two'}
            >
                {(single ? ['right'] : ['left', 'right']).map((side) =>
                    LEAVES.map((depth) => (
                        <span
                            key={`${side}-${depth}`}
                            className="book-leaf"
                            data-at={side}
                            data-depth={depth}
                            aria-hidden
                        />
                    ))
                )}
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
        </div>
    );
}
