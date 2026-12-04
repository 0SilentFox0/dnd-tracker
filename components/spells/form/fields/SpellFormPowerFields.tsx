'use client';

import { type ComponentType, useState } from 'react';

import { DIE_SIDES } from '../spell-form-defaults';
import { NumberOrFormulaInput } from './NumberOrFormulaInput';
import type { SpellFormFieldsProps } from './SpellFormBasicFields';
import { SpellTargetingFields } from './SpellTargetingFields';

import { HudSection } from '@/components/hud/form';
import { ZoneExtrasEditor } from '@/components/spells/form/effects/ZoneExtrasEditor';
import type { SpellMagicFieldsProps } from '@/components/systems';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/use-translator';
import { clamp } from '@/lib/utils/common/clamp';
import {
    type SpellCastingTime,
    TARGETING_BOUNDS,
} from '@/lib/utils/spells/model/schema';

export interface SpellMagicSystem {
    conditions: SpellMagicFieldsProps['conditions'];
    Fields: ComponentType<SpellMagicFieldsProps>;
}

export function SpellFormPowerFields({
    formData,
    setFormData,
    classesEnabled = false,
    magic,
    variables = [],
    utility = false,
}: SpellFormFieldsProps & {
    classesEnabled?: boolean;
    variables?: string[];
    magic?: SpellMagicSystem;
    utility?: boolean;
}) {
    const t = useTranslator();

    const { targeting, resolution } = formData;

    const tp = (key: string, values?: Record<string, string | number>) =>
        t(`spellEditor.power.${key}`, values);

    const [advanced, setAdvanced] = useState(false);

    const setExploding = (exploding: SpellCastingTime['exploding']) => {
        const { exploding: _old, ...rest } = formData.casting ?? {};

        const casting = exploding ? { ...rest, exploding } : rest;

        setFormData({
            ...formData,
            casting: Object.keys(casting).length ? casting : undefined,
        });
    };

    const zone = targeting.kind === 'template' ? targeting.zone : undefined;

    return (
        <div className="ds-fields [&>*]:min-w-0">
            <div className="ds-span">
                <Label htmlFor="dice">{tp('baseDice')}</Label>
                <BoundedNumberInput
                    id="dice"
                    min={0}
                    max={40}
                    value={formData.dice}
                    onCommit={(dice) => setFormData({ ...formData, dice })}
                    className="w-24"
                />
                <p className="mt-1 text-sm text-muted-foreground">
                    {tp('baseDiceHint')}
                </p>
            </div>
            <div className="ds-span">
                <Label variant="plain" className="flex items-center gap-2">
                    <Checkbox
                        id="exploding-on"
                        checked={!!formData.casting?.exploding}
                        onCheckedChange={(on) =>
                            setExploding(on === true ? {} : undefined)
                        }
                    />
                    {tp('exploding')}
                </Label>
                <p className="mt-1 text-sm text-muted-foreground">
                    {tp('explodingHint')}
                </p>
                {formData.casting?.exploding && (
                    <div className="mt-2">
                        <Label htmlFor="exploding-max">
                            {tp('explodingMax')}
                        </Label>
                        <NumberOrFormulaInput
                            id="exploding-max"
                            bounds={{ min: 0, max: 10 }}
                            optional
                            value={formData.casting.exploding.max}
                            variables={variables}
                            onChange={(max) =>
                                setExploding(max === undefined ? {} : { max })
                            }
                        />
                    </div>
                )}
            </div>
            {magic && !utility && (
                <magic.Fields
                    formData={formData}
                    setFormData={setFormData}
                    conditions={magic.conditions}
                />
            )}
            {!utility && (
                <SpellTargetingFields
                    value={{ targeting, resolution }}
                    onChange={(next) => setFormData({ ...formData, ...next })}
                    classesEnabled={classesEnabled}
                    magic={!!magic}
                    variables={variables}
                >
                    {targeting.kind === 'template' && (
                        <>
                            <div className="ds-span flex items-center gap-2">
                                <Switch
                                    id="zone-on"
                                    checked={!!targeting.zone}
                                    onCheckedChange={(on) =>
                                        setFormData({
                                            ...formData,
                                            targeting: {
                                                ...targeting,
                                                zone: on
                                                    ? { rounds: 3 }
                                                    : undefined,
                                            },
                                        })
                                    }
                                />
                                <Label htmlFor="zone-on">{tp('zone')}</Label>
                            </div>
                            {zone && (
                                <>
                                    {zone.rounds !== undefined && (
                                        <div>
                                            <Label htmlFor="zone-rounds">
                                                {tp('zoneRounds')}
                                            </Label>
                                            <NumberOrFormulaInput
                                                id="zone-rounds"
                                                bounds={{
                                                    min: TARGETING_BOUNDS
                                                        .zoneRounds[0],
                                                    max: TARGETING_BOUNDS
                                                        .zoneRounds[1],
                                                }}
                                                value={zone.rounds}
                                                variables={variables}
                                                onChange={(v) =>
                                                    v !== undefined &&
                                                    setFormData({
                                                        ...formData,
                                                        targeting: {
                                                            ...targeting,
                                                            zone: {
                                                                ...zone,
                                                                rounds: v,
                                                            },
                                                        },
                                                    })
                                                }
                                            />
                                        </div>
                                    )}
                                    <div>
                                        <Label htmlFor="zone-label">
                                            {tp('zoneLabel')}
                                        </Label>
                                        <Input
                                            id="zone-label"
                                            maxLength={60}
                                            value={zone.label ?? ''}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    targeting: {
                                                        ...targeting,
                                                        zone: {
                                                            ...zone,
                                                            label:
                                                                e.target
                                                                    .value ||
                                                                undefined,
                                                        },
                                                    },
                                                })
                                            }
                                        />
                                    </div>
                                    <ZoneExtrasEditor
                                        zone={zone}
                                        path="targeting.zone"
                                        onChange={(next) =>
                                            setFormData({
                                                ...formData,
                                                targeting: {
                                                    ...targeting,
                                                    zone: next,
                                                },
                                            })
                                        }
                                    />
                                </>
                            )}
                        </>
                    )}
                </SpellTargetingFields>
            )}
            {!magic &&
                (classesEnabled ||
                    formData.fixedDice !== undefined ||
                    formData.damageBonus != null) && (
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
                )}
            {!magic &&
                advanced &&
                (classesEnabled ||
                    formData.fixedDice !== undefined ||
                    formData.damageBonus != null) && (
                    <div className="ds-span" id="spell-power-advanced">
                        <HudSection title="5e">
                            <div className="ds-fields [&>*]:min-w-0">
                                <Label
                                    variant="plain"
                                    className="ds-span flex items-center gap-2"
                                >
                                    <Checkbox
                                        id="fixed-dice"
                                        checked={!!formData.fixedDice}
                                        onCheckedChange={(v) =>
                                            setFormData({
                                                ...formData,
                                                fixedDice: v === true,
                                            })
                                        }
                                    />
                                    {tp('fixedDice')}
                                </Label>
                                <div>
                                    <Label htmlFor="damage-bonus">
                                        {tp('damageBonus')}
                                    </Label>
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
                                                              Math.trunc(
                                                                  Number(
                                                                      e.target
                                                                          .value
                                                                  )
                                                              ),
                                                              -20,
                                                              40
                                                          ),
                                            })
                                        }
                                    />
                                </div>
                                <div className="ds-span">
                                    <Label htmlFor="spell-lists">
                                        {tp('lists')}
                                    </Label>
                                    <CommaListInput
                                        id="spell-lists"
                                        placeholder="Wizard, Sorcerer"
                                        value={formData.lists ?? []}
                                        onChange={(lists) =>
                                            setFormData({ ...formData, lists })
                                        }
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="die-sides">
                                        {tp('dieSides')}
                                    </Label>
                                    <SelectField
                                        id="die-sides"
                                        value={
                                            formData.dieSides
                                                ? String(formData.dieSides)
                                                : ''
                                        }
                                        onValueChange={(v) =>
                                            setFormData({
                                                ...formData,
                                                dieSides: v
                                                    ? parseInt(v)
                                                    : null,
                                            })
                                        }
                                        placeholder={tp('dieSidesDefault')}
                                        options={DIE_SIDES.map((n) => ({
                                            value: String(n),
                                            label: tp('dieSide', { n }),
                                        }))}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="upcast-dice">
                                        {tp('upcastDice')}
                                    </Label>
                                    <Input
                                        id="upcast-dice"
                                        type="number"
                                        min={0}
                                        max={10}
                                        value={formData.upcastDice ?? ''}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                upcastDice:
                                                    e.target.value === ''
                                                        ? null
                                                        : clamp(
                                                              parseInt(
                                                                  e.target.value
                                                              ) || 0,
                                                              0,
                                                              10
                                                          ),
                                            })
                                        }
                                        className="w-24"
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="upcast-targets">
                                        {tp('upcastTargets')}
                                    </Label>
                                    <Input
                                        id="upcast-targets"
                                        type="number"
                                        min={0}
                                        max={10}
                                        value={formData.upcastTargets ?? ''}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                upcastTargets:
                                                    e.target.value === ''
                                                        ? null
                                                        : clamp(
                                                              parseInt(
                                                                  e.target.value
                                                              ) || 0,
                                                              0,
                                                              10
                                                          ),
                                            })
                                        }
                                        className="w-24"
                                    />
                                </div>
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
                                    <Label
                                        htmlFor="add-ability-mod"
                                        className="cursor-pointer"
                                    >
                                        {tp('addAbilityMod')}
                                    </Label>
                                </div>
                            </div>
                        </HudSection>
                    </div>
                )}
        </div>
    );
}
