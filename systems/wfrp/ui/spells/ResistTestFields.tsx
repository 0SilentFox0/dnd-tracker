'use client';

import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/keys';
import { DIFFICULTY_KEYS } from '@/systems/wfrp/rules/percentile/difficulty';
import { SKILL_CATALOG } from '@/systems/wfrp/rules/skills/catalog';

export const TEST_OPTIONS = [
    ...CHARACTERISTIC_KEYS.map((key) => ({
        value: key,
        label: `gameTerms.characteristics.${key}.label`,
    })),
    ...SKILL_CATALOG.filter((s) => s.spec === 'none').map((s) => ({
        value: s.key,
        label: `gameTerms.wfrpSkills.${s.key}`,
    })),
];

const ON_PASS = ['none', 'half'] as const;

export function ResistTestFields({
    formData,
    setFormData,
    te,
}: Pick<SpellMagicFieldsProps, 'formData' | 'setFormData'> & {
    te(key: string): string;
}) {
    const t = useTranslator();

    const { resolution } = formData;

    if (resolution.kind !== 'systemTest') return null;

    const set = (patch: Partial<typeof resolution>) =>
        setFormData({ ...formData, resolution: { ...resolution, ...patch } });

    return (
        <>
            <div>
                <Label htmlFor="resist-test">{te('resistTest')}</Label>
                <SelectField
                    id="resist-test"
                    value={resolution.test}
                    onValueChange={(test) => set({ test })}
                    placeholder={te('resistTest')}
                    options={TEST_OPTIONS.map((o) => ({
                        value: o.value,
                        label: t(o.label),
                    }))}
                />
            </div>
            <div>
                <Label htmlFor="resist-difficulty">
                    {te('resistDifficulty')}
                </Label>
                <SelectField
                    id="resist-difficulty"
                    value={resolution.difficulty ?? 'average'}
                    onValueChange={(difficulty) => set({ difficulty })}
                    placeholder={te('resistDifficulty')}
                    options={DIFFICULTY_KEYS.map((k) => ({
                        value: k,
                        label: t(`gameTerms.difficulty.${k}`),
                    }))}
                />
            </div>
            <div>
                <Label htmlFor="resist-on-pass">{te('resistOnPass')}</Label>
                <SelectField
                    id="resist-on-pass"
                    value={resolution.onPass}
                    onValueChange={(onPass) =>
                        set({ onPass: onPass as (typeof ON_PASS)[number] })
                    }
                    placeholder={te('resistOnPass')}
                    options={ON_PASS.map((k) => ({
                        value: k,
                        label: te(`onPass_${k}`),
                    }))}
                />
            </div>
            <SwitchField
                id="resist-opposed"
                label={te('resistOpposed')}
                checked={resolution.opposed === true}
                onCheckedChange={(on) => set({ opposed: on || undefined })}
            />
        </>
    );
}
