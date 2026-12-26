'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { PlanTriggerCard } from './PlanTriggerCard';
import { PlanTriggerForm } from './PlanTriggerForm';

import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { SaveButton } from '@/components/ui/save-button';
import { PLAN_LIMITS } from '@/lib/constants/battle-plan';
import {
    type LeaveRef,
    useBattlePlan,
    usePlanDraft,
    usePlanRoster,
    usePlanSaving,
} from '@/lib/hooks/battles';
import { usePendingSaveStatus } from '@/lib/hooks/common';
import { mapTriggerRefs } from '@/lib/utils/battle/plan/bind';
import type { PlanTrigger } from '@/types/battle-plan';

const NO_TRIGGERS: PlanTrigger[] = [];

export interface BattlePlanEditorProps {
    campaignId: string;
    battleId: string;
    addToReserve?: () => void;
    /** For a host that can close the editor: it asks through this first */
    leaveRef?: LeaveRef;
}

const issuesOf = (all: string[], index: number) =>
    all
        .filter((p) => p.startsWith(`triggers.${index}.`))
        .map((p) => p.slice(`triggers.${index}.`.length));

function PlanEditorBody({
    campaignId,
    battleId,
    addToReserve,
    leaveRef,
}: BattlePlanEditorProps) {
    const t = useTranslations('battlePlan');

    const { plan, save } = useBattlePlan(campaignId, battleId);

    const saveStatus = usePendingSaveStatus({
        isPending: save.isPending,
        failed: !!save.error,
    });

    const roster = usePlanRoster(campaignId, battleId);

    const draft = usePlanDraft(plan?.triggers ?? NO_TRIGGERS);

    const submit = usePlanSaving(draft, save.send, leaveRef);

    const storedRefs = useMemo(() => {
        const refs = new Set<string>();

        for (const trigger of plan?.triggers ?? [])
            mapTriggerRefs(trigger, (ref) => {
                refs.add(ref);

                return ref;
            });

        return refs;
    }, [plan?.triggers]);

    const [editing, setEditing] = useState<number | null>(null);

    const { triggers } = draft;

    const editingTrigger = editing === null ? undefined : triggers[editing];

    const fired = plan?.state.fired ?? {};

    const atLimit = triggers.length >= PLAN_LIMITS.triggers;

    const add = () => {
        draft.set.add('roundStart');
        setEditing(triggers.length);
    };

    return (
        <div className="grid gap-3">
            {triggers.length === 0 ? (
                <EmptyState title={t('empty')} />
            ) : (
                <ul className="grid gap-2">
                    {triggers.map((trigger, i) => (
                        <PlanTriggerCard
                            key={trigger.id}
                            trigger={trigger}
                            fired={fired[trigger.id] ?? 0}
                            names={roster.nameOf}
                            issues={issuesOf(save.issues, i)}
                            position={{
                                first: i === 0,
                                last: i === triggers.length - 1,
                            }}
                            actions={{
                                onChange: (patch) =>
                                    draft.set.update(trigger.id, patch),
                                onEdit: () => setEditing(i),
                                onRemove: () => draft.set.remove(trigger.id),
                                onMove: (dir) =>
                                    draft.set.move(trigger.id, dir),
                            }}
                        />
                    ))}
                </ul>
            )}
            {atLimit && (
                <p className="text-sm text-hud-muted">
                    {t('editor.triggersMax')}
                </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    variant="outline"
                    disabled={atLimit}
                    onClick={add}
                >
                    <Plus className="size-4" />
                    {t('add')}
                </Button>
                <div className="ml-auto flex items-center gap-2">
                    {draft.dirty && (
                        <>
                            <span className="text-sm text-hud-muted">
                                {t('editor.unsaved')}
                            </span>
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={draft.reset}
                            >
                                {t('editor.revert')}
                            </Button>
                        </>
                    )}
                    <SaveButton
                        type="button"
                        status={saveStatus}
                        label={t('editor.save')}
                        dirty={draft.dirty}
                        onClick={() => void submit()}
                    />
                </div>
            </div>
            {draft.serverChanged && (
                <div
                    role="status"
                    className="flex flex-wrap items-center gap-2 text-sm text-hud-muted"
                >
                    {t('editor.serverChanged')}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={draft.reset}
                    >
                        {t('editor.reload')}
                    </Button>
                </div>
            )}
            {save.issues.length > 0 && (
                <p role="alert" className="text-sm text-hud-crimson-fg">
                    {t('editor.invalid')}
                </p>
            )}
            <ResponsiveDialog
                open={!!editingTrigger}
                onOpenChange={(open) => !open && setEditing(null)}
                hud
                size="lg"
                title={editingTrigger?.label || t('add')}
                footer={
                    <Button type="button" onClick={() => setEditing(null)}>
                        {t('cells.done')}
                    </Button>
                }
            >
                {editingTrigger && editing !== null && (
                    <PlanTriggerForm
                        trigger={editingTrigger}
                        roster={roster}
                        campaignId={campaignId}
                        issues={issuesOf(save.issues, editing)}
                        onChange={(patch) =>
                            draft.set.update(editingTrigger.id, patch)
                        }
                        addToReserve={addToReserve}
                        storedRefs={storedRefs}
                    />
                )}
            </ResponsiveDialog>
        </div>
    );
}

export function BattlePlanEditor(props: BattlePlanEditorProps) {
    return <PlanEditorBody {...props} />;
}
