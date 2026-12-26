'use client';

import { useTranslations } from 'next-intl';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { HUD_SELECT_TRIGGER_CLASS, HudSection } from '@/components/hud/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import type { BackgroundFormData } from '@/systems/d20/types/backgrounds';
import {
    SkillsField,
    ToolsField,
} from '@/systems/d20/ui/hero/choices/editor/BackgroundFields';

export function BackgroundBasicsTab({
    data,
    patch,
    originOptions,
}: {
    data: BackgroundFormData;
    patch: (next: Partial<BackgroundFormData>) => void;
    originOptions: { value: string; label: string }[];
}) {
    const t = useTranslations('backgrounds');

    return (
        <>
            <HudSection title={t('form.sections.identity')}>
                <div className="ds-fields">
                    <div className="space-y-2">
                        <Label htmlFor="background-name">
                            {t('form.name')}
                        </Label>
                        <Input
                            id="background-name"
                            required
                            value={data.name}
                            onChange={(e) => patch({ name: e.target.value })}
                        />
                    </div>
                    <ImageUpload
                        value={data.icon ?? ''}
                        onChange={(icon) => patch({ icon: icon || null })}
                        label={t('form.icon')}
                        fallbackText={data.name}
                        allowFile={false}
                    />
                    <div className="ds-span space-y-2">
                        <Label htmlFor="background-description">
                            {t('form.description')}
                        </Label>
                        <Textarea
                            id="background-description"
                            value={data.description ?? ''}
                            onChange={(e) =>
                                patch({
                                    description: e.target.value || null,
                                })
                            }
                        />
                    </div>
                </div>
            </HudSection>
            <HudSection title={t('form.sections.proficiencies')}>
                <div className="ds-fields">
                    <SkillsField data={data} patch={patch} />
                    <ToolsField data={data} patch={patch} />
                    <div className="space-y-2">
                        <Label htmlFor="background-origin">
                            {t('form.origin')}
                        </Label>
                        <SelectField
                            id="background-origin"
                            triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                            value={data.originFeatId ?? ''}
                            onValueChange={(originFeatId) =>
                                patch({
                                    originFeatId: originFeatId || null,
                                })
                            }
                            allowNone
                            noneLabel={t('form.noOrigin')}
                            options={originOptions}
                        />
                    </div>
                </div>
            </HudSection>
            <HudSection title={t('form.sections.equipment')}>
                <div className="space-y-2">
                    <Label htmlFor="background-equipment">
                        {t('form.equipment')}
                    </Label>
                    <Textarea
                        id="background-equipment"
                        value={data.equipmentText ?? ''}
                        onChange={(e) =>
                            patch({
                                equipmentText: e.target.value || null,
                            })
                        }
                    />
                    <p className="text-sm text-muted-foreground">
                        {t('form.equipmentNote')}
                    </p>
                </div>
            </HudSection>
        </>
    );
}
