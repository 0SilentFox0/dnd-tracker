'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { PathRowCard } from './PathRowCard';

import { Disclosure } from '@/components/ui/disclosure';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useLastDefined } from '@/lib/hooks/common';
import {
    chosenSubclassId,
    splitPathRows,
} from '@/systems/d20/rules/classes/path';
import type {
    ClassProgression,
    ProgressionItem,
    ProgressionRow,
} from '@/systems/d20/rules/classes/types';

interface CharacterPathProps {
    progression: ClassProgression;
    actions?: { onPick: (pickKey?: string) => void };
    names?: Record<string, string>;
}

export function CharacterPath({
    progression,
    actions,
    names,
}: CharacterPathProps) {
    const t = useTranslations('characterProfile.path');

    const { reached, focus, future } = splitPathRows(progression);

    const chosen = chosenSubclassId(progression);

    const [detail, setDetail] = useState<ProgressionItem | null>(null);

    const shownDetail = useLastDefined(detail);

    const card = (row: ProgressionRow) => (
        <PathRowCard
            key={row.level}
            row={row}
            progression={progression}
            chosen={chosen}
            onPick={actions?.onPick}
            onDetail={setDetail}
            names={names}
        />
    );

    const group = (rows: ProgressionRow[], label: string) =>
        rows.length > 0 ? (
            <Disclosure
                className="border-b-0"
                triggerClassName="min-h-11 gap-2 rounded-lg px-1 text-base text-hud-muted hover:text-hud-ink"
                chevronClassName="size-4"
                summary={label}
            >
                <div className="mt-2 space-y-3">{rows.map(card)}</div>
            </Disclosure>
        ) : null;

    return (
        <div className="space-y-3">
            {focus.map(card)}
            {group(reached, t('reached', { count: reached.length }))}
            {group(future, t('upcoming', { count: future.length }))}
            <Presence show={!!detail}>
                {(open) =>
                    shownDetail && (
                        <ResponsiveDialog
                            hud
                            open={open}
                            onOpenChange={(o) => !o && setDetail(null)}
                            title={shownDetail.name}
                        >
                            <p className="text-base whitespace-pre-line text-hud-ink">
                                {shownDetail.description}
                            </p>
                        </ResponsiveDialog>
                    )
                }
            </Presence>
        </div>
    );
}
