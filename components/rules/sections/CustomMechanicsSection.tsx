'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { ConflictNotes } from '../mechanics/ConflictNotes';
import { MechanicList } from '../mechanics/MechanicList';
import { RulesSection } from '../RulesSection';

import { LoadingState } from '@/components/common/states';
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

export function CustomMechanicsSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules.customMechanics');

    const mechanics = useCustomMechanics(form);

    const { selected, conflicts, issuesOf, actions } = mechanics;

    return (
        <RulesSection mechanic="customMechanics">
            <div className="@container space-y-4 py-3">
                <MechanicList mechanics={mechanics} />
                {selected ? (
                    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 border-t border-hud-accent/15 pt-4 @3xl:grid-cols-[minmax(0,1fr)_16rem]">
                        <div className="min-w-0 space-y-3">
                            <ConflictNotes
                                conflicts={conflicts.filter((c) =>
                                    c.mechanicIds.includes(selected.id)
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
                    <p className="text-sm text-hud-muted">{t('empty')}</p>
                )}
            </div>
        </RulesSection>
    );
}
