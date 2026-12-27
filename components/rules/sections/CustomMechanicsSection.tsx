'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import {
    ConflictNotes,
    useConflictText,
} from '../mechanics/ConflictNotes';
import { MechanicList } from '../mechanics/MechanicList';
import { RulesSection } from '../RulesSection';
import { MechanicActions } from '../share/MechanicActions';

import { DraftScalesProvider } from '@/components/abilities/fields/scale-options';
import { LoadingState } from '@/components/common/states';
import { HudSegmented } from '@/components/hud';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import { useCustomMechanics } from '@/lib/hooks/mechanics';

const loading = () => <LoadingState />;

const MechanicEditor = dynamic(
    () => import('../mechanics/MechanicEditor').then((m) => m.MechanicEditor),
    { loading }
);

const MechanicPreviewPanel = dynamic(
    () =>
        import('../mechanics/MechanicPreviewPanel').then(
            (m) => m.MechanicPreviewPanel
        ),
    { loading }
);

const ScalesPanel = dynamic(
    () => import('../scales/ScalesPanel').then((m) => m.ScalesPanel),
    { loading }
);

const TABS = ['mechanics', 'scales'] as const;

export function CustomMechanicsSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules.customMechanics');

    const tt = useTranslations('rulesBuilder.scales.tabs');

    const tm = useTranslations('rules.mechanics.customMechanics');

    const linked = useSearchParams()?.get('tab');

    const [tab, setTab] = useState<(typeof TABS)[number]>(
        linked === 'scales' ? 'scales' : 'mechanics'
    );

    const mechanics = useCustomMechanics(form);

    const conflictText = useConflictText();

    const { selected, conflicts, issuesOf, actions } = mechanics;

    return (
        <RulesSection mechanic="customMechanics">
            <DraftScalesProvider value={form.data.scales.list}>
                <div className="@container space-y-4 py-3">
                    <HudSegmented
                        id="rules-mechanics-tab"
                        label={tm('label')}
                        value={tab}
                        options={TABS.map((value) => ({
                            value,
                            label: tt(value),
                        }))}
                        onValueChange={setTab}
                    />
                    {tab === 'scales' ? (
                        <ScalesPanel form={form} />
                    ) : (
                        <>
                            <MechanicActions
                                campaignId={form.campaignId}
                                unsaved={form.isDirty}
                            />
                            <MechanicList mechanics={mechanics} />
                            {selected ? (
                                <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 border-t border-hud-accent/15 pt-4 @3xl:grid-cols-[minmax(0,1fr)_16rem]">
                                    <div className="min-w-0 space-y-3">
                                        <ConflictNotes
                                            textOf={conflictText}
                                            conflicts={conflicts.filter((c) =>
                                                c.mechanicIds.includes(
                                                    selected.id
                                                )
                                            )}
                                        />
                                        <MechanicEditor
                                            key={selected.id}
                                            campaignId={form.campaignId}
                                            mechanic={selected}
                                            issues={issuesOf(selected)}
                                            actions={actions}
                                        />
                                    </div>
                                    <MechanicPreviewPanel
                                        key={selected.id}
                                        mechanic={selected}
                                        rules={form.data}
                                    />
                                </div>
                            ) : (
                                <p className="text-sm text-hud-muted">
                                    {t('empty')}
                                </p>
                            )}
                        </>
                    )}
                </div>
            </DraftScalesProvider>
        </RulesSection>
    );
}
