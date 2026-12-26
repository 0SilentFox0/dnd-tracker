'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { SaveButton } from '@/components/ui/save-button';
import { Textarea } from '@/components/ui/textarea';
import { AI_LIMITS } from '@/lib/constants/platform/ai';
import { useSaveStatus, useUnsavedChangesGuard } from '@/lib/hooks/common';

interface AiInstructionsEditorProps {
    value: string;
    onSave: (text: string) => Promise<boolean>;
    pending?: boolean;
}

export function AiInstructionsEditor({
    value,
    onSave,
    pending = false,
}: AiInstructionsEditorProps) {
    const t = useTranslations('ai');

    const [draft, setDraft] = useState(value);

    const [saved, setSaved] = useState(value);

    const saveStatus = useSaveStatus();

    const over = draft.length > AI_LIMITS.instructionsChars;

    const changed = draft.trim() !== saved.trim();

    useUnsavedChangesGuard(changed);

    const save = async () => {
        const ok = await saveStatus.track(async () => {
            if (!(await onSave(draft))) throw new Error('save failed');
        });

        if (ok) setSaved(draft);
    };

    return (
        <div className="space-y-2">
            <Label
                variant="plain"
                htmlFor="ai-instructions"
                className="text-sm text-hud-muted"
            >
                {t('instructions.label')}
            </Label>
            <Textarea
                id="ai-instructions"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={6}
                placeholder={t('instructions.placeholder')}
            />
            <p className="text-xs text-hud-muted">{t('instructions.hint')}</p>
            <div className="flex items-center justify-between gap-3">
                <span
                    data-testid="ai-instructions-counter"
                    className={
                        over
                            ? 'text-sm text-hud-danger'
                            : 'text-sm text-hud-muted'
                    }
                >
                    {draft.length} / {AI_LIMITS.instructionsChars}
                </span>
                <SaveButton
                    onClick={() => void save()}
                    status={saveStatus.status}
                    dirty={changed}
                    disabled={over || pending}
                />
            </div>
        </div>
    );
}
