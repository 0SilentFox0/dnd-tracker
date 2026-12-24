'use client';

import { useTranslations } from 'next-intl';

import type { SpellFormFieldsProps } from '../../fields/SpellFormBasicFields';

import { HudSection } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { clamp } from '@/lib/utils/common/clamp';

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
                    <Input
                        aria-label={t('maxStacks')}
                        type="number"
                        min={1}
                        max={10}
                        value={formData.maxStacks ?? 3}
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                maxStacks: clamp(
                                    parseInt(e.target.value) || 1,
                                    1,
                                    10
                                ),
                            })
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
