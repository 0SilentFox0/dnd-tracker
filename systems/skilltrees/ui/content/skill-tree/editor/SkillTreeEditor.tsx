'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { AddBranchSheet } from './AddBranchSheet';
import { EditorErrorList } from './EditorErrorList';
import { EditorHeader } from './EditorHeader';
import { EditorTable } from './EditorTable';
import { SlotPicker } from './SlotPicker';

import '@/components/hud/hud.css';
import './editor.css';
import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import { HUD_SURFACE } from '@/components/hud';
import { useConfirm } from '@/lib/hooks/common';
import type { Translator } from '@/lib/i18n/translator';
import { useTranslator } from '@/lib/i18n/use-translator';
import { useSkillTreeEditor } from '@/systems/skilltrees/hooks';
import type { CellRef } from '@/systems/skilltrees/rules/progression';
import { cellSkillId } from '@/systems/skilltrees/rules/progression';

const refLabel = (
    ref: CellRef,
    branchName: (id: string) => string,
    t: Translator
) => {
    switch (ref.kind) {
        case 'ultimate':
            return t('cells.ultimate');
        case 'racial':
            return t('cells.racial', { tier: t(`tiers.${ref.level}`) });
        case 'level':
            return t('cells.level', {
                branch: branchName(ref.branchId),
                tier: t(`tiers.${ref.level}`),
            });
        case 'slot':
            return t('cells.slot', {
                branch: branchName(ref.branchId),
                circle: t(`circleShort.${ref.circle}`),
                n: ref.index + 1,
            });
    }
};

export function SkillTreeEditor({
    campaignId,
    canEdit = true,
}: {
    campaignId: string;
    canEdit?: boolean;
}) {
    const { state, view, actions } = useSkillTreeEditor(campaignId);

    const t = useTranslations('skillTree');

    const tr = useTranslator('skillTree');

    const confirm = useConfirm();

    const [picking, setPicking] = useState<{
        ref: CellRef;
        label: string;
    } | null>(null);

    const [adding, setAdding] = useState(false);

    const skillsById = useMemo(
        () => new Map(view.librarySkills.map((s) => [s.id, s])),
        [view.librarySkills]
    );

    const errorIds = useMemo(
        () => new Set(view.errors.map((e) => e.ref)),
        [view.errors]
    );

    const { raw, tree } = view;

    if (state.loadError)
        return <ErrorState error={state.loadError} onRetry={state.retryLoad} />;

    if (state.isLoading) return <LoadingState />;

    if (!raw || !tree) return <EmptyState title={t('editor.addRace')} />;

    const branchName = (id: string) =>
        tree.branches.find((b) => b.id === id)?.name ?? id;

    return (
        <div className={`${HUD_SURFACE} skill-tree-editor rounded-xl p-4`}>
            <EditorHeader
                state={state}
                actions={actions}
                canEdit={canEdit}
                hasErrors={view.errors.length > 0}
            />
            <EditorErrorList errors={view.errors} skillsById={skillsById} />
            <EditorTable
                raw={raw}
                tree={tree}
                skillsById={skillsById}
                errorIds={errorIds}
                readOnly={!canEdit}
                actions={{
                    onCell: (ref, label) => setPicking({ ref, label }),
                    onMove: actions.moveBranch,
                    onRemove: async (branchId, name) => {
                        if (
                            await confirm({
                                title: t('editor.removeConfirm.title', {
                                    name,
                                }),
                                description: t(
                                    'editor.removeConfirm.description'
                                ),
                                confirmLabel: t('editor.removeConfirm.confirm'),
                                destructive: true,
                            })
                        )
                            actions.removeBranch(branchId);
                    },
                    onAddBranch: () => setAdding(true),
                }}
            />
            <SlotPicker
                key={picking ? JSON.stringify(picking.ref) : 'none'}
                target={picking}
                current={picking ? cellSkillId(raw, picking.ref) : null}
                skills={view.librarySkills}
                usedAt={(id) => {
                    const at = view.locations.get(id)?.[0];

                    return at ? refLabel(at, branchName, tr) : null;
                }}
                onPick={(skillId) => {
                    if (picking) actions.setCell(picking.ref, skillId);

                    setPicking(null);
                }}
                onClose={() => setPicking(null)}
            />
            <AddBranchSheet
                open={adding}
                branches={view.availableBranches}
                actions={{
                    onClose: () => setAdding(false),
                    onAdd: (id) => {
                        actions.addBranch(id);
                        setAdding(false);
                    },
                    onCreate: async (input) => {
                        const ok = await actions.createBranch(input);

                        if (ok) setAdding(false);

                        return ok;
                    },
                }}
            />
        </div>
    );
}
