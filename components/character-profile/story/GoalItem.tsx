import { useTranslations } from 'next-intl';
import { Check, Pencil, Trash2, X } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { GoalAuthor, GoalKind, GoalStatus } from '@/lib/constants/characters';
import { cn } from '@/lib/utils';
import type { CharacterGoal } from '@/types/characters/state';

export const goalName = (g: CharacterGoal) => g.title ?? g.text;

export function GoalItem({
    goal: g,
    canCycle,
    canEdit,
    pending,
    onCycle,
    onEdit,
    onDelete,
}: {
    goal: CharacterGoal;
    canCycle: boolean;
    canEdit: boolean;
    pending: boolean;
    onCycle: () => void;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const t = useTranslations('characterProfile.goals');

    return (
        <li className="flex min-h-11 items-start gap-2 border-b border-hud-rule py-2.5 text-sm last:border-b-0">
            <HudButton
                type="button"
                disabled={!canCycle || pending}
                aria-label={t('statusLabel', {
                    name: goalName(g),
                    status: t(`status.${g.status}`),
                })}
                onClick={onCycle}
                className="flex size-8 shrink-0 items-center justify-center text-hud-accent-fg disabled:cursor-default"
            >
                {g.status === 'done' ? (
                    <Check className="size-4" />
                ) : g.status === 'failed' ? (
                    <X className="size-4" />
                ) : (
                    '◆'
                )}
            </HudButton>
            <div className="min-w-0 flex-1 pt-1.5">
                {(g.title || g.kind || g.author === GoalAuthor.PLAYER) && (
                    <div className="mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        {g.title && (
                            <span
                                className={cn(
                                    'hud-sc text-base',
                                    g.status === GoalStatus.ACTIVE
                                        ? 'text-hud-bone'
                                        : 'text-hud-muted line-through'
                                )}
                            >
                                {g.title}
                            </span>
                        )}
                        {g.kind && (
                            <span
                                className={cn(
                                    'rounded-sm border px-1.5 text-xs tracking-[.06em] uppercase',
                                    g.kind === GoalKind.SECRET
                                        ? 'border-hud-danger text-hud-danger'
                                        : 'border-hud-line text-hud-ink'
                                )}
                            >
                                {t(g.kind)}
                            </span>
                        )}
                        {g.author === GoalAuthor.PLAYER && (
                            <span className="inline-block rounded-sm border border-hud-info px-1 text-xs text-hud-info">
                                {t('fromPlayer')}
                            </span>
                        )}
                    </div>
                )}
                <p
                    className={cn(
                        'leading-relaxed',
                        g.status !== GoalStatus.ACTIVE || g.title
                            ? 'text-hud-muted'
                            : 'text-hud-bone',
                        g.status !== GoalStatus.ACTIVE && 'line-through'
                    )}
                >
                    {g.text}
                </p>
            </div>
            {canEdit && (
                <>
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t('editLabel', { name: goalName(g) })}
                        onClick={onEdit}
                    >
                        <Pencil className="size-4" />
                    </Button>
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t('deleteLabel', { name: goalName(g) })}
                        onClick={onDelete}
                    >
                        <Trash2 className="size-4" />
                    </Button>
                </>
            )}
        </li>
    );
}
