'use client';

import { useEffect } from 'react';

import '@/components/systems/install';
import { HudSection } from '@/components/hud/form';
import { RadioCards } from '@/components/rules/RadioCards';
import { useRulePresets } from '@/lib/hooks/rule-presets';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { RulePresetId } from '@/lib/utils/rules/presets/ids';

export interface PresetPickerProps {
    system: string | undefined;
    value: RulePresetId | undefined;
    onChange: (value: RulePresetId | undefined) => void;
}

export function PresetPicker({ system, value, onChange }: PresetPickerProps) {
    const t = useTranslator('rulePresets');

    const presets = useRulePresets(system);

    const gone = !!value && !!presets && !presets.includes(value);

    useEffect(() => {
        if (gone) onChange(undefined);
    }, [gone, onChange]);

    if (!presets?.length) return null;

    return (
        <HudSection title={t('picker.title')}>
            <div className="@container space-y-3">
                <p className="text-sm text-hud-muted">{t('picker.hint')}</p>
                <RadioCards
                    name="rulesPreset"
                    label={t('picker.title')}
                    value={value ?? 'standard'}
                    options={(['standard', ...presets] as const).map((id) => {
                        const at =
                            id === 'standard' ? 'standard' : `presets.${id}`;

                        return {
                            value: id,
                            label: t(`${at}.name`),
                            hint:
                                id === 'standard'
                                    ? t('picker.standardHint')
                                    : t(`${at}.description`),
                        };
                    })}
                    onChange={(id) =>
                        onChange(id === 'standard' ? undefined : id)
                    }
                />
            </div>
        </HudSection>
    );
}
