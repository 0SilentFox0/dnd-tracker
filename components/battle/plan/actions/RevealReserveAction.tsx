'use client';

import { useTranslations } from 'next-intl';

import { PlanCellPicker } from '../PlanCellPicker';
import type { ActionFormProps } from './types';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

export function RevealReserveAction({
    action,
    roster,
    issues,
    onChange,
    addToReserve,
    storedRefs,
}: ActionFormProps<'revealReserve'>) {
    const t = useTranslations('battlePlan');

    const toggle = (ref: string, on: boolean) =>
        onChange({
            ...action,
            participantIds: on
                ? [...action.participantIds, ref]
                : action.participantIds.filter((id) => id !== ref),
        });

    const known = new Set(roster.reserve.map((e) => e.ref));

    const stale = action.participantIds.filter((id) => !known.has(id));

    return (
        <div className="grid gap-2">
            {roster.reserve.length === 0 && (
                <p className="text-sm text-hud-muted">{t('editor.noReserve')}</p>
            )}
            {roster.reserve.map((e) => (
                <label key={e.ref} className="flex items-center gap-2 text-sm">
                    <Checkbox
                        checked={action.participantIds.includes(e.ref)}
                        onCheckedChange={(v) => toggle(e.ref, v === true)}
                    />
                    {e.name}
                </label>
            ))}
            {stale.map((ref) => {
                const revealed = storedRefs?.has(ref) ?? false;

                return (
                    <label
                        key={ref}
                        className={cn(
                            'flex items-center gap-2 text-sm',
                            !revealed && issues.length > 0 && 'text-hud-crimson-fg'
                        )}
                    >
                        <Checkbox checked onCheckedChange={() => toggle(ref, false)} />
                        {roster.nameOf(ref) || ref}
                        {revealed ? (
                            <span className="text-hud-muted">
                                {t('editor.alreadyRevealed')}
                            </span>
                        ) : (
                            <span role="alert">{t('errors.invalidRef')}</span>
                        )}
                    </label>
                );
            })}
            {addToReserve && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="justify-self-start"
                    onClick={addToReserve}
                >
                    {t('addToReserve')}
                </Button>
            )}
            <p className="hud-label">{t('editor.cellsOptional')}</p>
            <PlanCellPicker
                cells={action.cells ?? []}
                map={roster.map}
                onChange={(cells) =>
                    onChange({
                        ...action,
                        cells: cells.length > 0 ? cells : undefined,
                    })
                }
            />
        </div>
    );
}
