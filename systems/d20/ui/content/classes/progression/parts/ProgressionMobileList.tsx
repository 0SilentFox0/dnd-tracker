import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { open } from './cell';

import { HudChipTabs } from '@/components/hud/page';
import { cn } from '@/lib/utils';
import {
    Items,
    Picks,
    type ProgressionActions,
    STATE_CLASS,
} from '@/systems/d20/ui/content/classes/progression/ProgressionRowView';
import type { ClassProgression } from '@/types/classes';

export function ProgressionMobileList({
    progression: { subclasses, rows, color },
    actions,
}: {
    progression: ClassProgression;
    actions?: ProgressionActions;
}) {
    const t = useTranslations('classes.progression');

    const [picked, setPicked] = useState<string | null>(null);

    const mobileSub =
        picked ??
        subclasses.find((s) => s.chosen)?.id ??
        subclasses[0]?.id ??
        null;

    return (
        <div className="sm:hidden">
            {subclasses.length > 0 ? (
                <HudChipTabs
                    ariaLabel={t('subclass')}
                    items={subclasses.map((s) => ({
                        key: s.id,
                        label: s.name,
                        active: s.id === mobileSub,
                        onSelect: () => setPicked(s.id),
                    }))}
                />
            ) : null}
            <ol className="mt-2 space-y-2">
                {rows.map((row) => {
                    const sub = mobileSub
                        ? (row.bySubclass[mobileSub] ?? [])
                        : [];

                    const isEmpty =
                        row.base.length === 0 &&
                        sub.length === 0 &&
                        row.picks.length === 0;

                    return (
                        <li
                            key={row.level}
                            data-state={row.state}
                            className={cn(
                                'rounded-lg border border-hud-rule p-2',
                                STATE_CLASS[row.state],
                                actions?.onOpenLevel && 'cursor-pointer'
                            )}
                            data-testid={`row-${row.level}`}
                            onClick={(e) =>
                                open(e, () =>
                                    actions?.onOpenLevel?.(
                                        row.level,
                                        sub.length > 0 &&
                                            row.base.length === 0
                                            ? 'subclass'
                                            : 'base'
                                    )
                                )
                            }
                        >
                            <div className="mb-1 text-sm font-semibold">
                                {t('level')} {row.level}
                                {row.state === 'next' ? (
                                    <span className="ml-1 text-xs font-normal text-hud-muted">
                                        {t('next')}
                                    </span>
                                ) : null}
                            </div>
                            {isEmpty ? (
                                <span className="text-hud-muted">-</span>
                            ) : (
                                <>
                                    {row.base.length > 0 && (
                                        <Items
                                            items={row.base}
                                            accent={color}
                                        />
                                    )}
                                    {sub.length > 0 && (
                                        <Items items={sub} />
                                    )}
                                    {row.picks.length > 0 && (
                                        <Picks row={row} />
                                    )}
                                </>
                            )}
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
