'use client';

import { type FormEvent, useId } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus, Trash2, X } from 'lucide-react';

import type { InspectorDraft } from './EditorInspector';

import { HudButton } from '@/components/hud';
import { CharacterSelect } from '@/components/scenario/chips/CharacterSelect';
import { LegendColorPicker } from '@/components/scenario/editor/chrome/LegendColorPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { PAGE_STATUSES, SCENARIO_MAX_LEGEND } from '@/lib/constants/scenario';
import { useConfirm } from '@/lib/hooks/common';
import { type PageForm, useScenarioPageActions } from '@/lib/hooks/scenario';
import type {
    ScenarioPage,
    ScenarioPageStatus,
} from '@/types/scenario';

export function PagePropertiesForm({
    campaignId,
    page,
    draft,
    form: pageForm,
}: {
    campaignId: string;
    page: ScenarioPage;
    draft: InspectorDraft;
    form: PageForm;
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

    const { values: form, set } = pageForm;

    const { items } = pageForm.legend;

    const hintId = useId();

    const titleMissing = !form.title.trim();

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

        const completesScene =
            page.kind === 'scene' &&
            form.status === 'played' &&
            page.status !== 'played';

        try {
            await draft.hold(completesScene, () =>
                actions.updateMeta(page.id, {
                    title: form.title.trim(),
                    subtitle: form.subtitle.trim() || null,
                    status: form.status,
                    ...(page.kind === 'scene' && {
                        arc: form.arc.trim() || null,
                    }),
                    ...(page.kind === 'hero' && {
                        characterId: form.characterId || null,
                    }),
                })
            );

            const next = items.filter((i) => i.label.trim());

            if (JSON.stringify(next) !== JSON.stringify(legend))
                draft.setContent((c) => ({ ...c, legend: next }));
        } catch {
            // the mutation already shows the error toast
        }
    };

    return (
        <form className="sd-page-form" onSubmit={(e) => void submit(e)}>
            <div className="sd-field">
                <Label className="sd-field-label" htmlFor="sp-title">
                    {t('name')}
                </Label>
                <Input
                    id="sp-title"
                    required
                    aria-describedby={titleMissing ? hintId : undefined}
                    value={form.title}
                    maxLength={200}
                    onChange={(e) => set('title', e.target.value)}
                />
                {titleMissing && (
                    <p id={hintId} className="text-sm text-hud-muted">
                        {tf('titleRequired')}
                    </p>
                )}
            </div>
            <div className="sd-field">
                <Label className="sd-field-label" htmlFor="sp-subtitle">
                    {t('subtitle')}
                </Label>
                <Textarea
                    id="sp-subtitle"
                    rows={2}
                    className="sd-page-subtitle"
                    value={form.subtitle}
                    maxLength={500}
                    onChange={(e) =>
                        set('subtitle', e.target.value.replace(/\n+/g, ' '))
                    }
                />
            </div>
            <div className="sd-page-pair">
                {page.kind === 'scene' && (
                    <div className="sd-field">
                        <Label className="sd-field-label" htmlFor="sp-arc">
                            {t('arc')}
                        </Label>
                        <Input
                            id="sp-arc"
                            value={form.arc}
                            maxLength={120}
                            onChange={(e) => set('arc', e.target.value)}
                        />
                    </div>
                )}
                {page.kind === 'hero' && (
                    <div className="sd-field">
                        <Label
                            className="sd-field-label"
                            htmlFor="sp-character"
                        >
                            {t('character')}
                        </Label>
                        <CharacterSelect
                            campaignId={campaignId}
                            id="sp-character"
                            value={form.characterId}
                            onValueChange={(v) => set('characterId', v)}
                        />
                    </div>
                )}
                <div className="sd-field">
                    <Label className="sd-field-label" htmlFor="sp-status">
                        {t('status')}
                    </Label>
                    <SelectField
                        id="sp-status"
                        value={form.status}
                        onValueChange={(v) =>
                            set('status', v as ScenarioPageStatus)
                        }
                        options={statusOptions}
                    />
                </div>
            </div>
            <div className="sd-field">
                <span className="sd-field-label">{t('legend')}</span>
                {items.length > 0 && (
                    <ul className="sd-legend-edit">
                        {items.map((item, i) => (
                            <li key={i}>
                                <LegendColorPicker
                                    entry={item}
                                    onChange={(color) =>
                                        pageForm.legend.patch(i, { color })
                                    }
                                />
                                <Input
                                    aria-label={t('legendLabel')}
                                    title={item.label}
                                    value={item.label}
                                    maxLength={80}
                                    onChange={(e) =>
                                        pageForm.legend.patch(i, {
                                            label: e.target.value,
                                        })
                                    }
                                />
                                <HudButton
                                    type="button"
                                    className="sd-legend-x"
                                    aria-label={`${tActions('remove')}: ${item.label}`}
                                    title={tActions('remove')}
                                    onClick={() => pageForm.legend.remove(i)}
                                >
                                    <X className="size-4" aria-hidden />
                                </HudButton>
                            </li>
                        ))}
                    </ul>
                )}
                {items.length < SCENARIO_MAX_LEGEND && (
                    <HudButton
                        type="button"
                        className="sd-addline sd-field-add"
                        onClick={() =>
                            pageForm.legend.add({
                                kind: 'read',
                                label: tLegend('read'),
                            })
                        }
                    >
                        <Plus className="size-4" aria-hidden />
                        {t('addLegend')}
                    </HudButton>
                )}
            </div>
            <div className="sd-page-foot">
                <Button
                    type="submit"
                    className="flex-1"
                    disabled={
                        titleMissing || !pageForm.dirty || actions.isPending
                    }
                >
                    {tActions('save')}
                </Button>
                <HudButton
                    type="button"
                    className="sd-page-delete"
                    aria-label={t('deletePage')}
                    title={t('deletePage')}
                    disabled={actions.isPending}
                    onClick={() => void removePage()}
                >
                    <Trash2 className="size-4" aria-hidden />
                </HudButton>
            </div>
        </form>
    );
}
