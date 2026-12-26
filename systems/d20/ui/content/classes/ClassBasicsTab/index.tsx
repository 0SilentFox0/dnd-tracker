'use client';

import { useTranslations } from 'next-intl';

import {
    ProficiencyLists,
    SavingThrowsField,
    SkillChoicesFields,
} from './ProficiencySections';
import { SpellcastingFields } from './SpellcastingFields';

import { ColorField } from '@/components/common/fields/ColorField';
import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { HudSection } from '@/components/hud/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { HIT_DICE } from '@/systems/d20/constants/classes';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';
import type { HitDie } from '@/systems/d20/types/classes';

interface ClassBasicsTabProps {
    form: {
        data: ClassFormData;
        set: React.Dispatch<React.SetStateAction<ClassFormData>>;
    };
    campaignId?: string;
}

export function ClassBasicsTab({
    form: { data, set },
    campaignId,
}: ClassBasicsTabProps) {
    const t = useTranslations();

    const patch = (next: Partial<ClassFormData>) =>
        set((prev) => ({ ...prev, ...next }));

    return (
        <>
            <HudSection title={t('classes.basics.sections.identity')}>
                <div className="ds-fields">
                    <div className="space-y-2">
                        <Label htmlFor="class-name">
                            {t('classes.basics.name')}
                        </Label>
                        <Input
                            id="class-name"
                            value={data.name}
                            required
                            onChange={(e) => patch({ name: e.target.value })}
                        />
                    </div>

                    <ImageUpload
                        value={data.icon ?? ''}
                        onChange={(icon) => patch({ icon })}
                        label={t('classes.basics.icon')}
                        fallbackText={data.name}
                        allowFile={false}
                    />

                    <ColorField
                        id="class-color"
                        label={t('classes.basics.color')}
                        value={data.color ?? ''}
                        onChange={(color) => patch({ color })}
                    />

                    <div className="space-y-2">
                        <Label htmlFor="class-hit-die">
                            {t('classes.basics.hitDie')}
                        </Label>
                        <SelectField
                            id="class-hit-die"
                            value={String(data.hitDie)}
                            onValueChange={(v) =>
                                patch({ hitDie: Number(v) as HitDie })
                            }
                            options={HIT_DICE.map((d) => ({
                                value: String(d),
                                label: `d${d}`,
                            }))}
                        />
                    </div>
                </div>
            </HudSection>

            <HudSection title={t('classes.basics.sections.proficiencies')}>
                <div className="ds-fields">
                    <SavingThrowsField data={data} patch={patch} />

                    <ProficiencyLists data={data} patch={patch} />

                    <SkillChoicesFields data={data} patch={patch} />
                </div>
            </HudSection>

            <HudSection title={t('classes.basics.sections.spellcasting')}>
                <div className="ds-fields">
                    <SpellcastingFields
                        data={data}
                        patch={patch}
                        campaignId={campaignId}
                    />
                </div>
            </HudSection>
        </>
    );
}
