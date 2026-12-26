'use client';

import { type ReactNode, useId } from 'react';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import type { InspectorDraft } from './EditorInspector';
import { LegendFields } from './LegendFields';
import { usePageSaving } from './usePageSaving';

import { HudButton } from '@/components/hud';
import { CharacterSelect } from '@/components/scenario/chips/CharacterSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { PAGE_STATUSES } from '@/lib/constants/campaign/scenario';
import type { PageForm } from '@/lib/hooks/scenario';
import type {
    ScenarioPage,
    ScenarioPageStatus,
} from '@/types/campaign/scenario';

function Field({
    id,
    label,
    children,
}: {
    id: string;
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="sd-field">
            <Label className="sd-field-label" htmlFor={id}>
                {label}
            </Label>
            {children}
        </div>
    );
}

export function PagePropertiesForm({
    campaignId,
    page,
    draft,
    form,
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

    const saving = usePageSaving(campaignId, page, draft, form);

    const { titleMissing } = saving;

    const { values, set } = form;

    const hintId = useId();

    return (
        <form
            className="sd-page-form"
            onSubmit={(e) => {
                e.preventDefault();
                void saving.save();
            }}
        >
            <Field id="sp-title" label={t('name')}>
                <Input
                    id="sp-title"
                    required
                    aria-describedby={titleMissing ? hintId : undefined}
                    value={values.title}
                    maxLength={200}
                    onChange={(e) => set('title', e.target.value)}
                />
                {titleMissing && (
                    <p id={hintId} className="text-sm text-hud-muted">
                        {tf('titleRequired')}
                    </p>
                )}
            </Field>
            <Field id="sp-subtitle" label={t('subtitle')}>
                <Textarea
                    id="sp-subtitle"
                    rows={2}
                    className="sd-page-subtitle"
                    value={values.subtitle}
                    maxLength={500}
                    onChange={(e) =>
                        set('subtitle', e.target.value.replace(/\n+/g, ' '))
                    }
                />
            </Field>
            <div className="sd-page-pair">
                {page.kind === 'scene' && (
                    <Field id="sp-arc" label={t('arc')}>
                        <Input
                            id="sp-arc"
                            value={values.arc}
                            maxLength={120}
                            onChange={(e) => set('arc', e.target.value)}
                        />
                    </Field>
                )}
                {page.kind === 'hero' && (
                    <Field id="sp-character" label={t('character')}>
                        <CharacterSelect
                            campaignId={campaignId}
                            id="sp-character"
                            value={values.characterId}
                            onValueChange={(v) => set('characterId', v)}
                        />
                    </Field>
                )}
                <Field id="sp-status" label={t('status')}>
                    <SelectField
                        id="sp-status"
                        value={values.status}
                        onValueChange={(v) =>
                            set('status', v as ScenarioPageStatus)
                        }
                        options={PAGE_STATUSES.map((s) => ({
                            value: s,
                            label: tStatuses(s),
                        }))}
                    />
                </Field>
            </div>
            <LegendFields legend={form.legend} />
            <div className="sd-page-foot">
                <Button
                    type="submit"
                    className="flex-1"
                    disabled={titleMissing || !form.dirty || saving.isPending}
                >
                    {tActions('save')}
                </Button>
                <HudButton
                    type="button"
                    className="sd-page-delete"
                    aria-label={t('deletePage')}
                    title={t('deletePage')}
                    disabled={saving.isPending}
                    onClick={() => void saving.remove()}
                >
                    <Trash2 className="size-4" aria-hidden />
                </HudButton>
            </div>
        </form>
    );
}
