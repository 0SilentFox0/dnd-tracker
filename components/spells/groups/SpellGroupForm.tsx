'use client';

import { useTranslations } from 'next-intl';

import { SpellGroupPreviewCard } from './SpellGroupPreviewCard';

import { ColorField } from '@/components/common/fields/ColorField';
import { HudForm, HudFormPage, HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import { SPELL_GROUP_ICON_KEYS } from '@/lib/constants/spell-groups';
import { SPELL_NAME_MAX } from '@/lib/constants/spells';
import { useSpellGroupForm } from '@/lib/hooks/spells';
import { cn } from '@/lib/utils';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';
import type { SpellGroup } from '@/types/spells';

const FORM_ID = 'spell-group-form';

export function SpellGroupForm({
    campaignId,
    group,
}: {
    campaignId: string;
    group: SpellGroup;
}) {
    const t = useTranslations('spells.groupForm');

    const tc = useTranslations('common');

    const editor = useSpellGroupForm(campaignId, group, t('saveFailed'));

    const { data, set } = editor.form;

    const { name, color, icon } = data;

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: t('editTitle'),
                aside: t('editAside'),
                back: {
                    href: `/campaigns/${campaignId}/dm/spell-groups`,
                    label: tc('dmSections.spell-groups'),
                },
            }}
            actions={
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={editor.actions.cancel}
                    >
                        {tc('actions.cancel')}
                    </Button>
                    <Button
                        type="submit"
                        form={FORM_ID}
                        disabled={
                            editor.status.isSaving || !editor.status.canSubmit
                        }
                    >
                        {editor.status.isSaving
                            ? tc('actions.saving')
                            : tc('actions.save')}
                    </Button>
                </>
            }
            side={
                <HudSection title={tc('ui.previewTitle')}>
                    <SpellGroupPreviewCard
                        name={name}
                        color={color}
                        icon={icon}
                    />
                </HudSection>
            }
        >
            <HudForm id={FORM_ID} onSubmit={editor.actions.submit}>
                <div className="hud-form-panel space-y-4">
                    <FormField
                        label={t('name')}
                        htmlFor="spell-group-name"
                        required
                    >
                        <Input
                            id="spell-group-name"
                            value={name}
                            maxLength={SPELL_NAME_MAX}
                            onChange={(e) => set('name', e.target.value)}
                            required
                        />
                    </FormField>
                    <ColorField
                        id="spell-group-color"
                        label={t('color')}
                        value={color}
                        onChange={(v) => set('color', v)}
                    />
                    <FormField label={t('icon')} htmlFor="spell-group-icon">
                        <div className="flex flex-wrap gap-2">
                            {SPELL_GROUP_ICON_KEYS.map((key) => {
                                const Icon = getSpellGroupIcon({ icon: key });

                                return (
                                    <Button
                                        key={key}
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        aria-label={key}
                                        aria-pressed={icon === key}
                                        className={cn(
                                            icon === key &&
                                                'border-primary bg-primary/20'
                                        )}
                                        onClick={() => set('icon', key)}
                                    >
                                        <Icon className="h-4 w-4" />
                                    </Button>
                                );
                            })}
                        </div>
                    </FormField>
                </div>
            </HudForm>
        </HudFormPage>
    );
}
