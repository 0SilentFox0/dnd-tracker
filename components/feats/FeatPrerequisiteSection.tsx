'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';

import type { FeatSectionProps } from './FeatBasicsTab';

import { HudSection } from '@/components/hud/form';
import type { FeatPrerequisiteFieldsProps } from '@/components/systems/types';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { FeatEntryPrerequisite } from '@/types/content/feats';

export function FeatPrerequisiteSection({
    data,
    patch,
    advancement,
    Fields,
}: FeatSectionProps & {
    Fields?: ComponentType<FeatPrerequisiteFieldsProps>;
}) {
    const t = useTranslations('feats');

    const prereq = data.prerequisite;

    const setPrereq = (next: FeatEntryPrerequisite) =>
        patch({
            prerequisite: Object.fromEntries(
                Object.entries(next).filter(([, v]) => v !== undefined)
            ),
        });

    return (
        <HudSection title={t('form.prerequisites')}>
            <div className="ds-fields">
                <fieldset className="ds-span space-y-2">
                    <legend className="sr-only">
                        {t('form.prerequisites')}
                    </legend>
                    {!advancement && Fields && (
                        <Fields
                            value={prereq}
                            onChange={setPrereq}
                        />
                    )}
                    <Input
                        aria-label={t('form.prereqText')}
                        placeholder={t('form.prereqTextPlaceholder')}
                        value={prereq.text ?? ''}
                        onChange={(e) =>
                            setPrereq({
                                ...prereq,
                                text: e.target.value || undefined,
                            })
                        }
                    />
                </fieldset>
                <Label
                    variant="plain"
                    className="ds-span flex items-center gap-2 text-sm"
                >
                    <Checkbox
                        checked={data.repeatable}
                        onCheckedChange={(on) =>
                            patch({ repeatable: on === true })
                        }
                    />
                    {t('form.repeatable')}
                </Label>
            </div>
        </HudSection>
    );
}
