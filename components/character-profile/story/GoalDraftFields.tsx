'use client';
import type { KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Check, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { GOAL_TEXT_MAX, GOAL_TITLE_MAX } from '@/lib/constants/characters';
import type { GoalDraft, GoalEditor } from '@/lib/hooks/characters';

export function GoalDraftFields({
    draft,
    editor,
    autoFocus,
}: {
    draft: GoalDraft;
    editor: GoalEditor;
    autoFocus: boolean;
}) {
    const t = useTranslations('characterProfile.goals');

    const tc = useTranslations('common.actions');

    const commitOnEnter = (e: KeyboardEvent) => {
        if (e.key !== 'Enter' || e.shiftKey) return;

        e.preventDefault();
        void editor.commit();
    };

    return (
        <div className="mt-2 flex items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Input
                    aria-label={t('nameField')}
                    placeholder={t('namePlaceholder')}
                    maxLength={GOAL_TITLE_MAX}
                    value={draft.title}
                    onChange={(e) =>
                        editor.setDraft({ ...draft, title: e.target.value })
                    }
                    onKeyDown={commitOnEnter}
                    className="h-11"
                />
                <Textarea
                    aria-label={t('textField')}
                    maxLength={GOAL_TEXT_MAX}
                    value={draft.text}
                    onChange={(e) =>
                        editor.setDraft({ ...draft, text: e.target.value })
                    }
                    onKeyDown={commitOnEnter}
                    autoFocus={autoFocus}
                />
            </div>
            <Button
                type="button"
                aria-label={t('save')}
                disabled={editor.isPending || !editor.canCommit}
                onClick={() => void editor.commit()}
            >
                <Check className="size-4" />
            </Button>
            <Button
                type="button"
                variant="ghost"
                aria-label={tc('cancel')}
                onClick={() => editor.setDraft(null)}
            >
                <X className="size-4" />
            </Button>
        </div>
    );
}
