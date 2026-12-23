'use client';

import { type FormEvent, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { InspectorDraft } from './EditorInspector';

import { CharacterSelect } from '@/components/scenario/chips/CharacterSelect';
import { LegendColorPicker } from '@/components/scenario/editor/chrome/LegendColorPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { PAGE_STATUSES, SCENARIO_MAX_LEGEND } from '@/lib/constants/scenario';
import { useConfirm } from '@/lib/hooks/common';
import { useScenarioPageActions } from '@/lib/hooks/scenario';
import type {
    LegendEntry,
    ScenarioPage,
    ScenarioPageStatus,
} from '@/types/scenario';

const valuesOf = (page: ScenarioPage) => ({
    title: page.title,
    subtitle: page.subtitle ?? '',
    arc: page.arc ?? '',
    status: page.status,
    characterId: page.characterId ?? '',
});

export function PagePropertiesForm({
    campaignId,
    page,
    draft,
}: {
    campaignId: string;
    page: ScenarioPage;
    draft: InspectorDraft;
}) {
    const tf = useTranslations('common.form');

    const t = useTranslations('scenario.props');

    const tActions = useTranslations('common.actions');

    const tStatuses = useTranslations('scenario.pageStatuses');

    const tLegend = useTranslations('scenario.legendKinds');

    const statusOptions = PAGE_STATUSES.map((s) => ({
        value: s,
        label: tStatuses(s),
    }));

    const actions = useScenarioPageActions(campaignId);

    const { legend } = draft.content;

    const [form, setForm] = useState(() => valuesOf(page));

    const [items, setItems] = useState<LegendEntry[]>(legend);

    // a restored version or an applied proposal must not be overwritten by stale fields
    const source = JSON.stringify([valuesOf(page), legend]);

    const [seen, setSeen] = useState(source);

    if (source !== seen) {
        setSeen(source);
        setForm(valuesOf(page));
        setItems(legend);
    }

    const hintId = useId();

    const titleMissing = !form.title.trim();

    const set = <K extends keyof typeof form>(
        key: K,
        value: (typeof form)[K]
    ) => setForm((f) => ({ ...f, [key]: value }));

    const patchItem = (i: number, patch: Partial<LegendEntry>) =>
        setItems((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));

    const router = useRouter();

    const confirm = useConfirm();

    const removePage = async () => {
        if (
            !(await confirm({
                title: t('deleteTitle', { title: page.title }),
                description: t('deleteDescription'),
                confirmLabel: tActions('delete'),
            }))
        )
            return;

        try {
            await actions.remove(page.id);
            router.push(`/campaigns/${campaignId}/dm/scenario`);
        } catch {
            // the mutation already shows the error toast
        }
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();

        // a status change can bump the page version: an unsaved draft would then conflict
        if (titleMissing || !(await draft.flush())) return;

        try {
            await actions.updateMeta(page.id, {
                title: form.title.trim(),
                subtitle: form.subtitle.trim() || null,
                status: form.status,
                ...(page.kind === 'scene' && { arc: form.arc.trim() || null }),
                ...(page.kind === 'hero' && {
                    characterId: form.characterId || null,
                }),
            });

            const next = items.filter((i) => i.label.trim());

            if (JSON.stringify(next) !== JSON.stringify(legend))
                draft.setContent((c) => ({ ...c, legend: next }));
        } catch {
            // the mutation already shows the error toast
        }
    };

    return (
        <form className="sd-page-form space-y-4" onSubmit={(e) => void submit(e)}>
            <div className="space-y-1.5">
                <Label htmlFor="sp-title">{t('name')}</Label>
                <Input
                    id="sp-title"
                    required
                    value={form.title}
                    maxLength={200}
                    onChange={(e) => set('title', e.target.value)}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="sp-subtitle">{t('subtitle')}</Label>
                <Input
                    id="sp-subtitle"
                    value={form.subtitle}
                    maxLength={500}
                    onChange={(e) => set('subtitle', e.target.value)}
                />
            </div>
            {page.kind === 'scene' && (
                <div className="space-y-1.5">
                    <Label htmlFor="sp-arc">{t('arc')}</Label>
                    <Input
                        id="sp-arc"
                        value={form.arc}
                        maxLength={120}
                        onChange={(e) => set('arc', e.target.value)}
                    />
                </div>
            )}
            <div className="space-y-1.5">
                <Label htmlFor="sp-status">{t('status')}</Label>
                <SelectField
                    id="sp-status"
                    value={form.status}
                    onValueChange={(v) =>
                        set('status', v as ScenarioPageStatus)
                    }
                    options={statusOptions}
                />
            </div>
            {page.kind === 'hero' && (
                <div className="space-y-1.5">
                    <Label htmlFor="sp-character">{t('character')}</Label>
                    <CharacterSelect
                        campaignId={campaignId}
                        id="sp-character"
                        value={form.characterId}
                        onValueChange={(v) => set('characterId', v)}
                    />
                </div>
            )}
            <div className="space-y-2">
                <Label>{t('legend')}</Label>
                {items.map((item, i) => (
                    <div
                        key={i}
                        className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
                    >
                        <LegendColorPicker
                            entry={item}
                            onChange={(color) => patchItem(i, { color })}
                        />
                        <Input
                            aria-label={t('legendLabel')}
                            className="min-w-0 flex-1"
                            value={item.label}
                            maxLength={80}
                            onChange={(e) =>
                                patchItem(i, { label: e.target.value })
                            }
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                setItems((l) => l.filter((_, j) => j !== i))
                            }
                        >
                            {tActions('remove')}
                        </Button>
                    </div>
                ))}
                {items.length < SCENARIO_MAX_LEGEND && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            setItems((l) => [
                                ...l,
                                { kind: 'read', label: tLegend('read') },
                            ])
                        }
                    >
                        {t('addLegend')}
                    </Button>
                )}
            </div>
            {titleMissing && (
                <p id={hintId} className="text-sm text-hud-muted">
                    {tf('titleRequired')}
                </p>
            )}
            <div className="flex flex-wrap justify-between gap-2">
                <Button
                    type="button"
                    variant="destructive"
                    disabled={actions.isPending}
                    onClick={() => void removePage()}
                >
                    {t('deletePage')}
                </Button>
                <Button
                    type="submit"
                    aria-describedby={titleMissing ? hintId : undefined}
                    disabled={titleMissing || actions.isPending}
                >
                    {tActions('save')}
                </Button>
            </div>
        </form>
    );
}
