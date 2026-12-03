import { useTranslations } from 'next-intl';

import { CELL, open } from './cell';

import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { cn } from '@/lib/utils';
import {
    Items,
    Picks,
    type ProgressionActions,
    STATE_CLASS,
} from '@/systems/d20/ui/content/classes/progression/ProgressionRowView';
import type { ClassProgression } from '@/types/classes';

export function ProgressionTable({
    progression: { subclasses, rows, color },
    actions,
}: {
    progression: ClassProgression;
    actions?: ProgressionActions;
}) {
    const t = useTranslations('classes.progression');

    return (
        <table className="hidden w-full text-left sm:table">
            <thead>
                <tr className="text-xs text-hud-muted">
                    <th className="px-2 py-1">{t('level')}</th>
                    <th className="px-2 py-1">{t('base')}</th>
                    {subclasses.map((s) => (
                        <th key={s.id} className="px-2 py-1">
                            {s.icon ? (
                                <EntityIcon
                                    src={s.icon}
                                    name={s.name}
                                    size={20}
                                    className="mr-1 inline-flex size-5 rounded-sm align-middle"
                                />
                            ) : null}
                            {s.name}
                        </th>
                    ))}
                    <th className="px-2 py-1">{t('choice')}</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => (
                    <tr
                        key={row.level}
                        data-state={row.state}
                        className={STATE_CLASS[row.state]}
                    >
                        <td className={CELL}>
                            {row.level}
                            {row.state === 'next' ? (
                                <span className="ml-1 text-xs text-hud-muted">
                                    {t('next')}
                                </span>
                            ) : null}
                        </td>
                        <td
                            className={cn(
                                CELL,
                                actions?.onOpenLevel && 'cursor-pointer'
                            )}
                            data-testid={`base-${row.level}`}
                            onClick={(e) =>
                                open(e, () =>
                                    actions?.onOpenLevel?.(
                                        row.level,
                                        'base'
                                    )
                                )
                            }
                        >
                            <Items items={row.base} accent={color} />
                        </td>
                        {subclasses.map((s) => (
                            <td
                                key={s.id}
                                className={cn(
                                    CELL,
                                    actions?.onOpenLevel && 'cursor-pointer'
                                )}
                                onClick={(e) =>
                                    open(e, () =>
                                        actions?.onOpenLevel?.(
                                            row.level,
                                            'subclass'
                                        )
                                    )
                                }
                            >
                                <Items items={row.bySubclass[s.id] ?? []} />
                            </td>
                        ))}
                        <td className={CELL}>
                            <Picks row={row} />
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
