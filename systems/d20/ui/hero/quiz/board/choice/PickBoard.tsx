'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';

import { fitRows, isLong, PickList } from './PickList';
import type { PickRow } from './PickOption';
import { useShownRow } from './useShownRow';

import { HudButton } from '@/components/hud';

interface PickBoardProps {
    label: string;
    rows: PickRow[];
    picked: { ids: readonly string[]; target: number };
    onToggle: (id: string) => void;
    /** full text of a row for the reader under the list */
    read: (id: string) => ReactNode;
    /** a long list scrolls with its short texts instead of dropping them */
    scrolls?: boolean;
    /** what the reader says before a row is shown */
    intro?: string;
}

/** The options of one choice and, when they do not say everything themselves, a reader with the full text */
export function PickBoard({
    label,
    rows: source,
    picked,
    onToggle,
    read,
    scrolls = false,
    intro,
}: PickBoardProps) {
    const t = useTranslations('characterQuiz.board');

    const tc = useTranslations('choices.picker');

    const { shownId, readerRef, show, hover } = useShownRow();

    const [unfolded, setUnfolded] = useState(false);

    const locked = source.filter((r) => r.locked).length;

    const folds = locked > 0 && isLong(source);

    const open = folds && !unfolded ? source.filter((r) => !r.locked) : source;

    const rows = scrolls ? open : fitRows(open);

    const shown =
        rows.find((r) => r.id === shownId) ??
        rows.findLast((r) => picked.ids.includes(r.id));

    return (
        <>
            <PickList
                label={label}
                lockedTitle={tc('unavailable')}
                rows={rows}
                picked={picked}
                shownId={shown?.id ?? null}
                scrolls={scrolls}
                actions={{ toggle: onToggle, show, hover }}
            />
            {folds && (
                <HudButton
                    className="quiz-pick-fold"
                    aria-expanded={unfolded}
                    onClick={() => setUnfolded(!unfolded)}
                >
                    {unfolded
                        ? t('hideLocked')
                        : t('showLocked', { count: locked })}
                </HudButton>
            )}
            {rows.some((r) => r.more) && (
                <section
                    key={shown?.id}
                    ref={readerRef}
                    className="quiz-reader"
                    data-brief={!!intro || undefined}
                    data-empty={!shown || undefined}
                    aria-label={shown && t('fullText', { name: shown.name })}
                    tabIndex={shown ? 0 : undefined}
                >
                    {shown ? (
                        <>
                            <h5 className="quiz-reader-title hud-sc">
                                {shown.name}
                            </h5>
                            {read(shown.id)}
                        </>
                    ) : (
                        <p className="quiz-panel-note">
                            {intro ?? t('readHint')}
                        </p>
                    )}
                </section>
            )}
        </>
    );
}
