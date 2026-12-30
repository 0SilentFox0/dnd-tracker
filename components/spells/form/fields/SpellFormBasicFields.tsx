'use client';

import {
    spellCostKeysOf,
    type SpellFormData,
    spellLevelsUpTo,
} from '../spell-form-defaults';
import { SpellLimitsFields } from './SpellLimitsFields';

import { IconUrlField } from '@/components/common/fields/IconUrlField';
import { Label } from '@/components/ui/label';
import { LabeledInput, LabeledNumberInput } from '@/components/ui/labeled-input';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { SPELL_NAME_MAX } from '@/lib/constants/spells/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SystemLimits } from '@/lib/utils/rules/systems/limits';
import { DEFAULT_LIMITS } from '@/lib/utils/rules/systems/limits';
import type { SpellReactionOn } from '@/lib/utils/spells/model/schema';
import type { IdName } from '@/types/common';
import type { SpellCost } from '@/types/content/spells';

export interface SpellFormFieldsProps {
    formData: SpellFormData;
    setFormData: (data: SpellFormData) => void;
}

function SpellCostFields({
    formData,
    setFormData,
    magic,
    priced,
    maxAmount,
}: SpellFormFieldsProps & {
    magic: boolean;
    priced: boolean;
    maxAmount: number;
}) {
    const t = useTranslator();

    return (
        <>
            <div>
                <Label htmlFor="cost">{t('spellEditor.basic.cost')}</Label>
                <SelectField
                    id="cost"
                    value={formData.cost}
                    onValueChange={(value) =>
                        setFormData({
                            ...formData,
                            cost: value as SpellCost,
                            ...(value !== 'reaction' &&
                                formData.casting?.reactionOn && {
                                    casting: {
                                        ...formData.casting,
                                        reactionOn: undefined,
                                    },
                                }),
                            ...(value === 'long' && {
                                casting: {
                                    ...formData.casting,
                                    rounds: formData.casting?.rounds ?? 10,
                                },
                            }),
                        })
                    }
                    placeholder={t('spellEditor.basic.cost')}
                    options={spellCostKeysOf(magic).map((k) => ({
                        value: k,
                        label: t(`spells.costs.${k}`),
                    }))}
                />
            </div>
            {priced && (
                <div>
                    <Label htmlFor="action-amount">
                        {t('spellEditor.actionAmount')}
                    </Label>
                    <NumberInput
                        id="action-amount"
                        min={1}
                        max={maxAmount}
                        value={formData.casting?.actionAmount}
                        onChange={(actionAmount) =>
                            setFormData({
                                ...formData,
                                casting: {
                                    ...formData.casting,
                                    actionAmount,
                                },
                            })
                        }
                    />
                </div>
            )}
            {formData.cost === 'long' && (
                <LabeledNumberInput
                    id="casting-rounds"
                    label={t('spellEditor.basic.castingRounds')}
                    min={2}
                    max={144000}
                    emptyValue={10}
                    value={formData.casting?.rounds ?? 10}
                    onChange={(rounds) =>
                        setFormData({
                            ...formData,
                            casting: { ...formData.casting, rounds },
                        })
                    }
                />
            )}
            {formData.cost === 'reaction' && (
                <>
                    <LabeledInput
                        containerClassName="ds-span"
                        id="reaction-trigger"
                        label={t('spellEditor.basic.reactionTrigger')}
                        value={formData.casting?.trigger ?? ''}
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                casting: {
                                    ...formData.casting,
                                    trigger: e.target.value || undefined,
                                },
                            })
                        }
                    />
                    <ReactionOnFields
                        value={formData.casting?.reactionOn}
                        onChange={(reactionOn) =>
                            setFormData({
                                ...formData,
                                casting: { ...formData.casting, reactionOn },
                            })
                        }
                    />
                </>
            )}
        </>
    );
}

export function SpellFormBasicFields({
    formData,
    setFormData,
    spellGroups,
    magic = false,
    priced = false,
    limits = DEFAULT_LIMITS,
}: SpellFormFieldsProps & {
    spellGroups: IdName[];
    magic?: boolean;
    priced?: boolean;
    limits?: Required<SystemLimits>;
}) {
    const t = useTranslator();

    return (
        <div className="ds-fields [&>*]:min-w-0">
            <LabeledInput
                containerClassName="ds-span"
                id="name"
                label={t('spellEditor.basic.name')}
                value={formData.name}
                onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                }
                required
                maxLength={SPELL_NAME_MAX}
                placeholder={t('spellEditor.basic.name')}
            />
            {!magic && (
                <div>
                    <Label htmlFor="level">
                        {t('spellEditor.basic.level')}
                    </Label>
                    <SelectField
                        id="level"
                        value={String(formData.level)}
                        onValueChange={(value) =>
                            setFormData({ ...formData, level: parseInt(value) })
                        }
                        placeholder={t('spellEditor.basic.levelPlaceholder')}
                        options={spellLevelsUpTo(
                            limits.spellRank.max,
                            formData.level
                        ).map((n) => ({
                            value: String(n),
                            label: t(`gameTerms.spellLevels.${n}`),
                        }))}
                    />
                </div>
            )}
            <SpellCostFields
                formData={formData}
                setFormData={setFormData}
                magic={magic}
                priced={priced}
                maxAmount={limits.actionAmount.max}
            />
            <SpellLimitsFields
                casting={formData.casting}
                onChange={(casting) => setFormData({ ...formData, casting })}
            />
            <div className="ds-span">
                <Label htmlFor="groupId">{t('spellEditor.basic.school')}</Label>
                <SelectField
                    id="groupId"
                    value={formData.groupId ?? ''}
                    onValueChange={(value) =>
                        setFormData({ ...formData, groupId: value || null })
                    }
                    placeholder={t('spellEditor.basic.schoolPlaceholder')}
                    options={spellGroups.map((g) => ({
                        value: g.id,
                        label: g.name,
                    }))}
                    allowNone
                    noneLabel={t('spellEditor.basic.noSchool')}
                />
            </div>
        </div>
    );
}

export function SpellDescriptionField({ formData, setFormData }: SpellFormFieldsProps) {
    const t = useTranslator();

    return (
    <div className="min-w-0">
        <Label htmlFor="description">
            {t('spellEditor.basic.description')}
        </Label>
        <Textarea
            id="description"
            value={formData.description ?? ''}
            onChange={(e) =>
                setFormData({
                    ...formData,
                    description: e.target.value || null,
                })
            }
            placeholder={t('spellEditor.basic.descriptionPlaceholder')}
            rows={3}
        />
    </div>
    );
}

export function SpellAppearanceField({ formData, setFormData }: SpellFormFieldsProps) {
    const t = useTranslator();

    return (
    <div className="min-w-0">
        <Label htmlFor="appearanceDescription">
            {t('spellEditor.basic.appearance')}
        </Label>
        <Textarea
            id="appearanceDescription"
            value={formData.appearanceDescription ?? ''}
            onChange={(e) =>
                setFormData({
                    ...formData,
                    appearanceDescription: e.target.value || null,
                })
            }
            placeholder={t('spellEditor.basic.appearancePlaceholder')}
            rows={3}
        />
    </div>
    );
}

export function SpellIconField({ formData, setFormData }: SpellFormFieldsProps) {
    const t = useTranslator();

    return (
    <div className="min-w-0">
        <IconUrlField
            id="icon"
            label={t('spellEditor.basic.icon')}
            value={formData.icon ?? ''}
            onChange={(icon) =>
                setFormData({ ...formData, icon: icon || null })
            }
            fallbackText={formData.name}
        />
    </div>
    );
}

function ReactionOnFields({
    value,
    onChange,
}: {
    value: SpellReactionOn | undefined;
    onChange: (value: SpellReactionOn | undefined) => void;
}) {
    const t = useTranslator();

    const hit = value?.on === 'hitAgainst';

    return (
        <>
            <div className="ds-span">
                <Label htmlFor="reaction-on">
                    {t('spellEditor.basic.reactionOn.label')}
                </Label>
                <SelectField
                    id="reaction-on"
                    value={value?.on ?? 'none'}
                    onValueChange={(on) =>
                        onChange(
                            on === 'none'
                                ? undefined
                                : {
                                      on: on as SpellReactionOn['on'],
                                      ...(on === 'hitAgainst' && value
                                          ? {
                                                whose: value.whose,
                                                attackKind: value.attackKind,
                                            }
                                          : {}),
                                  }
                        )
                    }
                    options={(
                        ['none', 'hitAgainst', 'damageTaken'] as const
                    ).map((k) => ({
                        value: k,
                        label: t(`spellEditor.basic.reactionOn.${k}`),
                    }))}
                />
            </div>
            {hit && (
                <>
                    <div>
                        <Label htmlFor="reaction-whose">
                            {t('spellEditor.basic.reactionOn.whose')}
                        </Label>
                        <SelectField
                            id="reaction-whose"
                            value={value.whose ?? 'self'}
                            onValueChange={(whose) =>
                                onChange({
                                    ...value,
                                    whose: whose as 'self' | 'ally',
                                })
                            }
                            options={(['self', 'ally'] as const).map((k) => ({
                                value: k,
                                label: t(`spellEditor.basic.reactionOn.${k}`),
                            }))}
                        />
                    </div>
                    <div>
                        <Label htmlFor="reaction-attack-kind">
                            {t('spellEditor.basic.reactionOn.attackKind')}
                        </Label>
                        <SelectField
                            id="reaction-attack-kind"
                            value={value.attackKind ?? 'any'}
                            onValueChange={(k) =>
                                onChange({
                                    ...value,
                                    attackKind:
                                        k === 'any'
                                            ? undefined
                                            : (k as 'melee' | 'ranged'),
                                })
                            }
                            options={(['any', 'melee', 'ranged'] as const).map(
                                (k) => ({
                                    value: k,
                                    label: t(
                                        `spellEditor.basic.reactionOn.${k}`
                                    ),
                                })
                            )}
                        />
                    </div>
                </>
            )}
        </>
    );
}
