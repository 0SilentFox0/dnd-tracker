'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { DIE_SIDES } from '../../spell-form-defaults';
import type { SpellFormFieldsProps } from '../SpellFormBasicFields';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { clamp } from '@/lib/utils/common/clamp';

interface UpcastFieldProps {
    id: string;
    label: string;
    value: number | null | undefined;
    onChange: (value: number | null) => void;
}

function UpcastField({ id, label, value, onChange }: UpcastFieldProps) {
    return (
        <div>
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                type="number"
                min={0}
                max={10}
                value={value ?? ''}
                onChange={(e) =>
                    onChange(
                        e.target.value === ''
                            ? null
                            : clamp(parseInt(e.target.value) || 0, 0, 10)
                    )
                }
                className="w-24"
            />
        </div>
    );
}

function DamageFields({ formData, setFormData }: SpellFormFieldsProps) {
    const tp = useTranslations('spellEditor.power');

    return (
        <>
            <Label variant="plain" className="ds-span flex items-center gap-2">
                <Checkbox
                    id="fixed-dice"
                    checked={!!formData.fixedDice}
                    onCheckedChange={(v) =>
                        setFormData({ ...formData, fixedDice: v === true })
                    }
                />
                {tp('fixedDice')}
            </Label>
            <div>
                <Label htmlFor="damage-bonus">{tp('damageBonus')}</Label>
                <Input
                    id="damage-bonus"
                    type="number"
                    min={-20}
                    max={40}
                    value={formData.damageBonus ?? ''}
                    onChange={(e) =>
                        setFormData({
                            ...formData,
                            damageBonus:
                                e.target.value === ''
                                    ? null
                                    : clamp(
                                          Math.trunc(Number(e.target.value)),
                                          -20,
                                          40
                                      ),
                        })
                    }
                />
            </div>
        </>
    );
}

function CastingFields({ formData, setFormData }: SpellFormFieldsProps) {
    const tp = useTranslations('spellEditor.power');

    return (
        <>
            <div className="ds-span">
                <Label htmlFor="spell-lists">{tp('lists')}</Label>
                <CommaListInput
                    id="spell-lists"
                    placeholder="Wizard, Sorcerer"
                    value={formData.lists ?? []}
                    onChange={(lists) => setFormData({ ...formData, lists })}
                />
            </div>
            <div>
                <Label htmlFor="die-sides">{tp('dieSides')}</Label>
                <SelectField
                    id="die-sides"
                    value={formData.dieSides ? String(formData.dieSides) : ''}
                    onValueChange={(v) =>
                        setFormData({
                            ...formData,
                            dieSides: v ? parseInt(v) : null,
                        })
                    }
                    placeholder={tp('dieSidesDefault')}
                    options={DIE_SIDES.map((n) => ({
                        value: String(n),
                        label: tp('dieSide', { n }),
                    }))}
                />
            </div>
            <UpcastField
                id="upcast-dice"
                label={tp('upcastDice')}
                value={formData.upcastDice}
                onChange={(upcastDice) =>
                    setFormData({ ...formData, upcastDice })
                }
            />
            <UpcastField
                id="upcast-targets"
                label={tp('upcastTargets')}
                value={formData.upcastTargets}
                onChange={(upcastTargets) =>
                    setFormData({ ...formData, upcastTargets })
                }
            />
            <div className="ds-span flex items-center gap-2">
                <Checkbox
                    id="add-ability-mod"
                    checked={!!formData.addAbilityMod}
                    onCheckedChange={(checked) =>
                        setFormData({
                            ...formData,
                            addAbilityMod: checked === true,
                        })
                    }
                />
                <Label htmlFor="add-ability-mod" className="cursor-pointer">
                    {tp('addAbilityMod')}
                </Label>
            </div>
        </>
    );
}

export function AdvancedPowerFields({
    formData,
    setFormData,
    shown,
}: SpellFormFieldsProps & { shown: boolean }) {
    const tp = useTranslations('spellEditor.power');

    const [advanced, setAdvanced] = useState(false);

    if (!shown) return null;

    return (
        <>
            <div className="ds-span">
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-expanded={advanced}
                    aria-controls="spell-power-advanced"
                    onClick={() => setAdvanced((v) => !v)}
                >
                    {advanced ? tp('advancedHide') : tp('advancedShow')}
                </Button>
            </div>
            {advanced && (
                <div className="ds-span" id="spell-power-advanced">
                    <HudSection title="5e">
                        <div className="ds-fields [&>*]:min-w-0">
                            <DamageFields
                                formData={formData}
                                setFormData={setFormData}
                            />
                            <CastingFields
                                formData={formData}
                                setFormData={setFormData}
                            />
                        </div>
                    </HudSection>
                </div>
            )}
        </>
    );
}
