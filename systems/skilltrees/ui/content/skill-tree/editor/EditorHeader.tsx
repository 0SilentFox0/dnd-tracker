import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { SelectItem } from '@/components/ui/select';
import { SelectField } from '@/components/ui/select-field';
import type { useSkillTreeEditor } from '@/systems/skilltrees/hooks';

type Editor = ReturnType<typeof useSkillTreeEditor>;

export function EditorHeader({
    state,
    actions,
    canEdit,
    hasErrors,
}: {
    state: Editor['state'];
    actions: Editor['actions'];
    canEdit: boolean;
    hasErrors: boolean;
}) {
    const t = useTranslations('skillTree');

    const tc = useTranslations('common.actions');

    return (
            <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="hud-sc text-xl text-hud-ink">
                    {t('editor.title')}
                </span>
                <SelectField
                    value={state.race ?? ''}
                    onValueChange={(v) => void actions.setRace(v)}
                    triggerClassName="w-40"
                    disabled={!canEdit}
                >
                    {state.races.map((r) => (
                        <SelectItem key={r.id} value={r.name}>
                            {r.name}
                        </SelectItem>
                    ))}
                </SelectField>
                {canEdit && state.dirty && (
                    <span className="text-xs text-hud-ink italic">
                        {t('editor.unsaved')}
                    </span>
                )}
                <span className="flex-1" />
                {canEdit && (
                    <>
                        <Button
                            variant="outline"
                            onClick={actions.cancel}
                            disabled={!state.dirty}
                        >
                            {tc('cancel')}
                        </Button>
                        <Button
                            onClick={() => void actions.save()}
                            disabled={
                                !state.dirty ||
                                state.isSaving ||
                                hasErrors
                            }
                        >
                            {tc('save')}
                        </Button>
                    </>
                )}
            </div>
    );
}
