'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { useProfile } from '../ProfileContext';
import { GoalDraftFields } from './GoalDraftFields';
import { GoalItem, goalName } from './GoalItem';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import type { GoalEditor } from '@/lib/hooks/characters';
import { useConfirm } from '@/lib/hooks/common';
import {
    canAddGoal,
    canCycleGoalStatus,
    canEditGoal,
} from '@/lib/utils/characters/goals';
import type { CharacterGoal } from '@/types/character-state';

export function GoalList({ editor }: { editor: GoalEditor }) {
    const { viewer } = useProfile().sheet;

    const t = useTranslations('characterProfile.goals');

    const tc = useTranslations('common.actions');

    const confirm = useConfirm();

    const { goals, draft, setDraft } = editor;

    const remove = async (g: CharacterGoal) => {
        if (
            await confirm({
                title: t('deleteConfirm', { name: goalName(g) }),
                confirmLabel: tc('delete'),
            })
        )
            await editor.remove(g);
    };

    return (
        <HudSection panel title={t('title')}>
            {!viewer.isDM && (
                <p className="mb-2 text-sm text-hud-muted">{t('audience')}</p>
            )}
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
                        pending={editor.isPending}
                        onCycle={() => void editor.cycle(g)}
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
                <GoalDraftFields draft={draft} editor={editor} />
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
