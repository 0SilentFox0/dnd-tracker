'use client';
import { type KeyboardEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Plus, X } from 'lucide-react';

import { useProfile } from '../ProfileContext';
import { GoalItem, goalName } from './GoalItem';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    GOAL_TEXT_MAX,
    GOAL_TITLE_MAX,
    GoalAuthor,
    GoalStatus,
} from '@/lib/constants/characters';
import { useCharacterGoals } from '@/lib/hooks/characters';
import { useConfirm } from '@/lib/hooks/common';
import {
    canAddGoal,
    canCycleGoalStatus,
    canEditGoal,
    nextGoalStatus,
    sortGoalsByStatus,
} from '@/lib/utils/characters/goals';
import { shortId } from '@/lib/utils/common/short-id';
import type { CharacterGoal } from '@/types/characters';

export function GoalList() {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.goals');

    const tc = useTranslations('common.actions');

    const { save, isPending } = useCharacterGoals(campaignId, characterId);

    const confirm = useConfirm();

    const isDM = sheet.viewer.isDM;

    const all = sheet.story.goals;

    const goals = sortGoalsByStatus(all);

    const viewer = sheet.viewer;

    const [draft, setDraft] = useState<{
        id: string | null;
        title: string;
        text: string;
    } | null>(null);

    const send = (next: CharacterGoal[]) =>
        isDM
            ? save(
                  next,
                  all.map((g) => g.id)
              )
            : save(next.filter((g) => g.author === GoalAuthor.PLAYER));

    const commit = async () => {
        const text = draft?.text.trim().slice(0, GOAL_TEXT_MAX);

        if (!draft || !text) return;

        const title = draft.title.trim().slice(0, GOAL_TITLE_MAX) || undefined;

        const next = draft.id
            ? all.map((g) => (g.id === draft.id ? { ...g, text, title } : g))
            : [
                  ...all,
                  {
                      id: shortId(),
                      text,
                      ...(title && { title }),
                      status: GoalStatus.ACTIVE,
                      author: isDM ? GoalAuthor.DM : GoalAuthor.PLAYER,
                  },
              ];

        if (await send(next)) setDraft(null);
    };

    const commitOnEnter = (e: KeyboardEvent) => {
        if (e.key !== 'Enter' || e.shiftKey) return;

        e.preventDefault();
        void commit();
    };

    const remove = async (g: CharacterGoal) => {
        if (
            await confirm({
                title: t('deleteConfirm', { name: goalName(g) }),
                confirmLabel: tc('delete'),
            })
        )
            await send(all.filter((x) => x.id !== g.id));
    };

    return (
        <HudSection panel title={t('title')}>
            {goals.length === 0 && (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            )}
            <ul>
                {goals.map((g) => (
                    <GoalItem
                        key={g.id}
                        goal={g}
                        canCycle={canCycleGoalStatus(viewer)}
                        canEdit={canEditGoal(viewer, g)}
                        pending={isPending}
                        onCycle={() =>
                            void send(
                                all.map((x) =>
                                    x.id === g.id
                                        ? { ...x, status: nextGoalStatus(x.status) }
                                        : x
                                )
                            )
                        }
                        onEdit={() =>
                            setDraft({
                                id: g.id,
                                title: g.title ?? '',
                                text: g.text,
                            })
                        }
                        onDelete={() => void remove(g)}
                    />
                ))}
            </ul>
            {draft ? (
                <div className="mt-2 flex items-start gap-2">
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <Input
                            aria-label={t('nameField')}
                            placeholder={t('namePlaceholder')}
                            maxLength={GOAL_TITLE_MAX}
                            value={draft.title}
                            onChange={(e) =>
                                setDraft({ ...draft, title: e.target.value })
                            }
                            onKeyDown={commitOnEnter}
                            className="h-11"
                        />
                        <Textarea
                            aria-label={t('textField')}
                            maxLength={GOAL_TEXT_MAX}
                            value={draft.text}
                            onChange={(e) =>
                                setDraft({ ...draft, text: e.target.value })
                            }
                            onKeyDown={commitOnEnter}
                            autoFocus
                        />
                    </div>
                    <Button
                        type="button"
                        aria-label={t('save')}
                        disabled={isPending || !draft.text.trim()}
                        onClick={() => void commit()}
                    >
                        <Check className="size-4" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        aria-label={tc('cancel')}
                        onClick={() => setDraft(null)}
                    >
                        <X className="size-4" />
                    </Button>
                </div>
            ) : (
                canAddGoal(viewer) && (
                    <Button
                        type="button"
                        variant="ghost"
                        className="mt-1 gap-1 px-0 text-hud-ink"
                        onClick={() =>
                            setDraft({ id: null, title: '', text: '' })
                        }
                    >
                        <Plus className="size-4" />
                        {t('add')}
                    </Button>
                )
            )}
        </HudSection>
    );
}
