'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { QuestFields } from './QuestFields';
import { QuestObjectivesFields } from './QuestObjectivesFields';

import { ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { MarkerPickerDialog } from '@/components/world/nav/MarkerPickerDialog';
import { useConfirm } from '@/lib/hooks/common';
import { useQuestActions } from '@/lib/hooks/quests';
import { questInputOf } from '@/lib/utils/quests/quest-input';
import type { QuestInput, QuestView } from '@/types/quests';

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

    const confirm = useConfirm();

    const actions = useQuestActions(campaignId);

    const [picker, setPicker] = useState(false);

    const [data, setData] = useState(() => questInputOf(quest));

    const pending = actions.save.isPending || actions.remove.isPending;

    const set = <K extends keyof QuestInput>(key: K, value: QuestInput[K]) =>
        setData((d) => ({ ...d, [key]: value }));

    return (
        <>
            <ResponsiveDialog
                open={open}
                onOpenChange={(o) => {
                    if (!o && !pending) onClose();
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
                        try {
                            await actions.save.mutateAsync({
                                data,
                                id: quest?.id,
                            });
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
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={pending}
                            onClick={async () => {
                                if (
                                    await confirm({
                                        title: t('deleteConfirm'),
                                        destructive: true,
                                        onConfirm: () =>
                                            actions.remove.mutateAsync(
                                                quest.id
                                            ),
                                    })
                                )
                                    onClose();
                            }}
                        >
                            {t('delete')}
                        </Button>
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
