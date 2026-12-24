'use client';

import { useTranslations } from 'next-intl';

import type { SpellFormFieldsProps } from '../../fields/SpellFormBasicFields';

import { HudSection } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';

export function StackingSection({
    formData,
    setFormData,
}: SpellFormFieldsProps) {
    const t = useTranslations('spellEditor.effects');

    return (
        <HudSection title={t('stackingTitle')}>
            <div className="flex items-center gap-3">
                <Checkbox
                    id="spell-stackable"
                    checked={formData.stackable}
                    onCheckedChange={(checked) =>
                        setFormData({
                            ...formData,
                            stackable: checked === true,
                            maxStacks:
                                checked === true
                                    ? (formData.maxStacks ?? 3)
                                    : null,
                        })
                    }
                />
                <Label
                    htmlFor="spell-stackable"
                    className="cursor-pointer font-medium"
                >
                    {t('stackable')}
                </Label>
                {formData.stackable && (
                    <NumberInput
                        aria-label={t('maxStacks')}
                        min={1}
                        max={10}
                        emptyValue={1}
                        value={formData.maxStacks ?? 3}
                        onChange={(maxStacks) =>
                            setFormData({ ...formData, maxStacks })
                        }
                        className="w-20"
                    />
                )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
                {t('stackingHint')}
            </p>
        </HudSection>
    );
}
