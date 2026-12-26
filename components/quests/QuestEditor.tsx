'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { QuestFields } from './QuestFields';
import { QuestObjectivesFields } from './QuestObjectivesFields';

import { ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { MarkerPickerDialog } from '@/components/world/nav/MarkerPickerDialog';
import { useConfirm, useGuardedClose } from '@/lib/hooks/common';
import { useQuestActions } from '@/lib/hooks/quests';
import { changedFields } from '@/lib/utils/common/records/changed-fields';
import { questInputOf } from '@/lib/utils/quests/quest-input';
import type { QuestInput, QuestView } from '@/types/campaign/quests';

function QuestDeleteButton({
    disabled,
    remove,
    onRemoved,
}: {
    disabled: boolean;
    remove: () => Promise<unknown>;
    onRemoved: () => void;
}) {
    const t = useTranslations('quests');

    const confirm = useConfirm();

    return (
        <Button
            type="button"
            variant="destructive"
            disabled={disabled}
            onClick={async () => {
                if (
                    await confirm({
                        title: t('deleteConfirm'),
                        destructive: true,
                        onConfirm: remove,
                    })
                )
                    onRemoved();
            }}
        >
            {t('delete')}
        </Button>
    );
}

export function QuestEditor({
    campaignId,
    quest,
    open = true,
    onClose,
}: {
    campaignId: string;
    quest?: QuestView;
    open?: boolean;
    onClose(): void;
}) {
    const t = useTranslations('quests');

    const actions = useQuestActions(campaignId);

    const [picker, setPicker] = useState(false);

    const [seed] = useState(() => questInputOf(quest));

    const [data, setData] = useState(seed);

    const pending = actions.save.isPending || actions.remove.isPending;

    const close = useGuardedClose(
        Object.keys(changedFields(seed, data)).length > 0,
        onClose
    );

    const set = <K extends keyof QuestInput>(key: K, value: QuestInput[K]) =>
        setData((d) => ({ ...d, [key]: value }));

    return (
        <>
            <ResponsiveDialog
                open={open}
                onOpenChange={(o) => {
                    if (!o && !pending) void close();
                }}
                title={t(quest ? 'edit' : 'new')}
                hud
                size="lg"
                footer={
                    <>
                        <Button
                            variant="outline"
                            disabled={pending}
                            onClick={onClose}
                        >
                            {t('cancel')}
                        </Button>
                        <Button
                            type="submit"
                            form="quest-editor"
                            disabled={pending}
                        >
                            {t('save')}
                        </Button>
                    </>
                }
            >
                <form
                    id="quest-editor"
                    className="space-y-4"
                    onSubmit={async (event) => {
                        event.preventDefault();

                        const changed = quest
                            ? changedFields(seed, data)
                            : data;

                        if (Object.keys(changed).length === 0) return onClose();

                        try {
                            await actions.save.mutateAsync(
                                quest
                                    ? { data: changed, id: quest.id }
                                    : { data, id: undefined }
                            );
                            onClose();
                        } catch {}
                    }}
                >
                    {(actions.save.error || actions.remove.error) && (
                        <ErrorState
                            error={actions.save.error || actions.remove.error}
                        />
                    )}
                    <QuestFields
                        data={data}
                        set={set}
                        onPickMarker={() => setPicker(true)}
                    />
                    <QuestObjectivesFields
                        objectives={data.objectives}
                        onChange={(next) => set('objectives', next)}
                    />
                    {quest && (
                        <QuestDeleteButton
                            disabled={pending}
                            remove={() => actions.remove.mutateAsync(quest.id)}
                            onRemoved={onClose}
                        />
                    )}
                </form>
            </ResponsiveDialog>
            <MarkerPickerDialog
                campaignId={campaignId}
                open={picker}
                onOpenChange={setPicker}
                onPick={(ref) => {
                    set('markerId', ref.markerId);
                    setPicker(false);
                }}
            />
        </>
    );
}
