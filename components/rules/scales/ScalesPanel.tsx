'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';

import { ScaleList } from './ScaleList';
import { ScalePreview } from './ScalePreview';

import { LoadingState } from '@/components/common/states';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import { useScaleSection } from '@/lib/hooks/mechanics';
import { missingRestEvents } from '@/lib/utils/rules/rest-kinds';
import type { ScaleConflict } from '@/lib/utils/rules/scales/conflicts';

const ScaleEditor = dynamic(
    () => import('./ScaleEditor').then((m) => m.ScaleEditor),
    { loading: () => <LoadingState /> }
);

export function ScalesPanel({ form }: { form: RulesFormState }) {
    const t = useTranslations('rulesBuilder.scales');

    const scales = useScaleSection(form);

    const { selected, conflicts, nameOf } = scales;

    const textOf = (c: ScaleConflict) =>
        c.code === 'unknownScale'
            ? t(`conflicts.${c.code}`)
            : t(`conflicts.${c.code}`, {
                  name: c.scale ? nameOf(c.scale) : '',
                  threshold: c.threshold ?? '',
              });

    return (
        <div className="space-y-4">
            <ScaleList scales={scales} />
            {conflicts.length > 0 && (
                <ul className="space-y-1 rounded-lg px-3 py-2 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-edge)]">
                    {conflicts.map((c, i) => (
                        <li key={i} className="flex gap-2">
                            <TriangleAlert
                                aria-hidden
                                className="mt-0.5 size-4 shrink-0 text-hud-accent-fg"
                            />
                            {textOf(c)}
                        </li>
                    ))}
                </ul>
            )}
            {selected ? (
                <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 border-t border-hud-accent/15 pt-4 @3xl:grid-cols-[minmax(0,1fr)_16rem]">
                    <div className="min-w-0">
                        <ScaleEditor
                            key={selected.id}
                            campaignId={form.campaignId}
                            scale={selected}
                            restsOff={!form.data.outOfCombat.persistResources}
                            missingRests={missingRestEvents(form.data)}
                            scales={scales}
                        />
                    </div>
                    <ScalePreview
                        key={selected.id}
                        scale={selected}
                        name={nameOf(selected)}
                        rules={form.data}
                    />
                </div>
            ) : (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            )}
        </div>
    );
}
