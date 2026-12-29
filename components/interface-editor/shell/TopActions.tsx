'use client';

import { useTranslations } from 'next-intl';
import { Eye, Pencil, Redo2, Save, Undo2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { SaveButton } from '@/components/ui/save-button';
import {
    type LayoutEditorOf,
    useShortcutLabels,
} from '@/lib/hooks/battle-interface';

const STEP_CLASS = 'rounded-lg text-hud-ink aria-disabled:opacity-40';

function HistoryButtons<Id extends string>({
    edit,
}: {
    edit: LayoutEditorOf<Id>['edit'];
}) {
    const t = useTranslations('battleInterface.editor');

    const keys = useShortcutLabels();

    return (
        <div className="ie-group">
            <HudIconButton
                size="md"
                aria-label={t('undo')}
                title={
                    edit.canUndo ? `${t('undo')} (${keys.undo})` : t('undoNone')
                }
                aria-disabled={!edit.canUndo || undefined}
                className={STEP_CLASS}
                onClick={edit.undo}
            >
                <Undo2 className="size-5" aria-hidden />
            </HudIconButton>
            <HudIconButton
                size="md"
                aria-label={t('redo')}
                title={
                    edit.canRedo ? `${t('redo')} (${keys.redo})` : t('redoNone')
                }
                aria-disabled={!edit.canRedo || undefined}
                className={STEP_CLASS}
                onClick={edit.redo}
            >
                <Redo2 className="size-5" aria-hidden />
            </HudIconButton>
        </div>
    );
}

/** Editor | Preview, the history and Save */
export function TopActions<Id extends string>({
    editor,
    onPreview,
}: {
    editor: LayoutEditorOf<Id>;
    onPreview(): void;
}) {
    const t = useTranslations('battleInterface.editor');

    const { edit, save } = editor;

    const keys = useShortcutLabels();

    return (
        <div className="ie-actions flex items-center justify-end gap-2">
            <Button variant="outline" aria-pressed className="ie-chosen">
                <Pencil aria-hidden />
                {t('editorMode')}
            </Button>
            <Button variant="outline" aria-pressed={false} onClick={onPreview}>
                <Eye aria-hidden />
                {t('preview')}
            </Button>
            <span className="ie-rule h-6 w-px bg-hud-faint-deco" aria-hidden />
            <HistoryButtons edit={edit} />
            <SaveButton
                title={`${t('save')} (${keys.save})`}
                status={save.pending ? 'saving' : 'idle'}
                dirty={save.dirty}
                onClick={() => void save.run()}
            >
                <Save className="mr-2 inline size-4" aria-hidden />
                {t('save')}
            </SaveButton>
        </div>
    );
}
