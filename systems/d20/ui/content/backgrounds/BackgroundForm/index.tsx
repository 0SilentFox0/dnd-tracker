'use client';

import { useTranslations } from 'next-intl';

import { BackgroundBasicsTab } from './BackgroundBasicsTab';

import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudForm, HudFormPage, HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { useBackgroundForm } from '@/systems/d20/hooks/backgrounds/useBackgroundForm';
import { useBackgroundFormView } from '@/systems/d20/hooks/backgrounds/useBackgroundFormView';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import { BackgroundPreviewCard } from '@/systems/d20/ui/content/backgrounds/BackgroundPreviewCard';
import { ChoiceListEditor } from '@/systems/d20/ui/hero/choices/editor/ChoiceListEditor';

const FORM_ID = 'background-form';

export function BackgroundForm({
    campaignId,
    background,
}: {
    campaignId: string;
    background: BackgroundData;
}) {
    const t = useTranslations('backgrounds');

    const tc = useTranslations('common');

    const {
        form: { data, patch },
        validation: { invalid, setInvalid },
        status: { isSaving },
        actions,
    } = useBackgroundForm(campaignId, background);

    const { preview, originOptions } = useBackgroundFormView(
        campaignId,
        background.id,
        data
    );

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: t('form.editTitle'),
                aside: t('form.editAside'),
                back: {
                    href: `/campaigns/${campaignId}/dm/backgrounds`,
                    label: tc('dmSections.backgrounds'),
                },
            }}
            actions={
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={actions.cancel}
                    >
                        {tc('actions.cancel')}
                    </Button>
                    <Button
                        type="submit"
                        form={FORM_ID}
                        disabled={invalid || isSaving}
                    >
                        {isSaving ? tc('actions.saving') : tc('actions.save')}
                    </Button>
                </>
            }
            side={
                <>
                    <HudSection title={tc('ui.previewTitle')}>
                        <BackgroundPreviewCard
                            data={preview}
                            originName={
                                originOptions.find(
                                    (o) => o.value === preview.originFeatId
                                )?.label ?? null
                            }
                        />
                    </HudSection>
                    <SourceNotes
                        campaignId={campaignId}
                        kind="backgrounds"
                        targetId={background.id}
                    />
                </>
            }
        >
            <HudForm
                id={FORM_ID}
                onSubmit={actions.submit}
                tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
                tabs={[
                    {
                        id: 'basics',
                        label: tc('tabs.basic'),
                        content: (
                            <BackgroundBasicsTab
                                data={data}
                                patch={patch}
                                originOptions={originOptions}
                            />
                        ),
                    },
                    {
                        id: 'choices',
                        label: tc('tabs.choices'),
                        invalid,
                        content: (
                            <ChoiceListEditor
                                campaignId={campaignId}
                                owner="background"
                                value={data.choices}
                                onChange={(choices) => patch({ choices })}
                                onValidityChange={(valid) => setInvalid(!valid)}
                            />
                        ),
                    },
                ]}
            />
        </HudFormPage>
    );
}
