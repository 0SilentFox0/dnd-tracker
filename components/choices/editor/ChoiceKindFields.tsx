'use client';

import { useTranslations } from 'next-intl';

import { ChoiceOptionsEditor } from './ChoiceOptionsEditor';
import { SpellGrantEditor } from './SpellGrantEditor';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, ABILITY_SCORE_CAP } from '@/lib/constants/abilities';
import { CHOICE_LIMITS, FEAT_TYPES } from '@/lib/constants/choices';
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells';
import { useTranslator } from '@/lib/i18n/use-translator';
import { toggleItem } from '@/lib/utils/common/collections';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';
import type { Choice, ChoiceOwner } from '@/types/choices';
import type { ClassColumn } from '@/types/classes';

interface KindFieldsProps {
    choice: Choice;
    onPatch: (patch: Partial<Choice>) => void;
}

function FlagCheckbox({
    checked,
    label,
    onChange,
}: {
    checked: boolean;
    label: string;
    onChange: (next: true | undefined) => void;
}) {
    return (
        <Label variant="plain" className="flex items-center gap-2 text-sm">
            <Checkbox
                checked={checked}
                onCheckedChange={(v) => onChange(v === true ? true : undefined)}
            />
            {label}
        </Label>
    );
}

const CIRCLES = Array.from({ length: MAX_SPELL_LEVEL + 1 }, (_, i) => i);

export function SkillChoiceFields({ choice, onPatch }: KindFieldsProps) {
    const t = useTranslations();

    return (
        <div className="space-y-1">
            <p className="text-xs text-hud-muted">
                {t(
                    choice.kind === 'expertise'
                        ? 'choices.fields.skillsAnyExpertise'
                        : 'choices.fields.skillsAny'
                )}
            </p>
            <div className="flex flex-wrap gap-3 text-sm">
                {SKILL_KEYS.map((s) => (
                    <Label
                        variant="plain"
                        key={s}
                        className="flex items-center gap-1"
                    >
                        <Checkbox
                            checked={choice.skills?.includes(s) ?? false}
                            onCheckedChange={() =>
                                onPatch({
                                    skills: toggleItem(choice.skills, s),
                                })
                            }
                        />
                        {t(`gameTerms.dndSkills.${s}`)}
                    </Label>
                ))}
            </div>
        </div>
    );
}

export function AbilityScoreChoiceFields({ choice, onPatch }: KindFieldsProps) {
    const t = useTranslations('choices');

    const tg = useTranslator('gameTerms');

    return (
        <>
            <Label variant="plain" className="block text-sm">
                {t('fields.maxPerAbility')}
                <Input
                    type="number"
                    min={1}
                    max={CHOICE_LIMITS.points}
                    aria-label={t('fields.maxPerAbilityAria')}
                    value={choice.maxPerAbility ?? ''}
                    onChange={(e) =>
                        onPatch({
                            maxPerAbility: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                        })
                    }
                />
            </Label>
            <div className="flex flex-wrap items-end gap-3 text-sm">
                {ABILITY_KEYS.map((a) => (
                    <Label
                        variant="plain"
                        key={a}
                        className="flex items-center gap-1"
                    >
                        <Checkbox
                            checked={choice.abilities?.includes(a) ?? false}
                            onCheckedChange={() =>
                                onPatch({
                                    abilities: toggleItem(choice.abilities, a),
                                })
                            }
                        />
                        {tg(`abilities.${a}.label`)}
                    </Label>
                ))}
                <Label variant="plain" className="flex items-center gap-2">
                    {t('fields.points')}
                    <Input
                        type="number"
                        min={1}
                        max={CHOICE_LIMITS.points}
                        className="w-20"
                        aria-label={t('fields.pointsAria')}
                        value={choice.points ?? 1}
                        onChange={(e) =>
                            onPatch({ points: Number(e.target.value) || 1 })
                        }
                    />
                </Label>
                <Label variant="plain" className="flex items-center gap-2">
                    {t('fields.cap')}
                    <Input
                        type="number"
                        min={1}
                        max={CHOICE_LIMITS.max}
                        className="w-20"
                        aria-label={t('fields.capAria')}
                        value={choice.max ?? ABILITY_SCORE_CAP}
                        onChange={(e) =>
                            onPatch({
                                max:
                                    Number(e.target.value) || ABILITY_SCORE_CAP,
                            })
                        }
                    />
                </Label>
            </div>
            <FlagCheckbox
                checked={!!choice.bindsAbility}
                label={t('fields.bindsAbility')}
                onChange={(bindsAbility) => onPatch({ bindsAbility })}
            />
        </>
    );
}

export function SpellChoiceFields({
    choice,
    owner,
    onPatch,
}: KindFieldsProps & { owner: ChoiceOwner }) {
    const t = useTranslations('choices');

    const rule = choice.spells;

    return (
        <>
            <SpellGrantEditor
                value={choice.grant}
                onChange={(grant) => onPatch({ grant })}
            />
            <FlagCheckbox
                checked={!!choice.castWithBound}
                label={t('fields.castWithBound')}
                onChange={(castWithBound) => onPatch({ castWithBound })}
            />
            {rule && (
                <div className="flex flex-wrap items-end gap-3 text-sm">
                    <Label
                        variant="plain"
                        className="flex flex-1 items-center gap-2"
                    >
                        {t('fields.lists')}
                        <CommaListInput
                            aria-label={t('fields.listsAria')}
                            placeholder="Wizard, Cleric"
                            value={rule.lists}
                            onChange={(lists) =>
                                onPatch({ spells: { ...rule, lists } })
                            }
                        />
                    </Label>
                    <Label variant="plain" className="flex items-center gap-2">
                        {t('fields.minCircle')}
                        <SelectField
                            aria-label={t('fields.minCircleAria')}
                            triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                            value={String(rule.minLevel)}
                            onValueChange={(v) =>
                                onPatch({
                                    spells: { ...rule, minLevel: Number(v) },
                                })
                            }
                            options={CIRCLES.map((c) => ({
                                value: String(c),
                                label: String(c),
                            }))}
                        />
                    </Label>
                    <Label variant="plain" className="flex items-center gap-2">
                        {t('fields.maxCircle')}
                        <SelectField
                            aria-label={t('fields.maxCircleAria')}
                            triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                            value={String(rule.maxLevel)}
                            onValueChange={(v) =>
                                onPatch({
                                    spells: {
                                        ...rule,
                                        maxLevel:
                                            v === 'slots' ? 'slots' : Number(v),
                                    },
                                })
                            }
                            options={[
                                ...CIRCLES.map((c) => ({
                                    value: String(c),
                                    label: String(c),
                                })),
                                ...(owner === 'class'
                                    ? [
                                          {
                                              value: 'slots',
                                              label: t('fields.slotsMax'),
                                          },
                                      ]
                                    : []),
                            ]}
                        />
                    </Label>
                </div>
            )}
        </>
    );
}

interface OptionChoiceFieldsProps extends KindFieldsProps {
    campaignId: string;
    owner: ChoiceOwner;
    classColumns: readonly ClassColumn[];
    errors: {
        report: (key: string, count: number) => void;
        drop: (key: string) => void;
        prefix: string;
    };
}

export function OptionChoiceFields({
    choice,
    onPatch,
    campaignId,
    owner,
    classColumns,
    errors,
}: OptionChoiceFieldsProps) {
    const t = useTranslations();

    return (
        <>
            {choice.kind === 'feat' && (
                <div className="flex flex-wrap gap-3 text-sm">
                    {FEAT_TYPES.map((type) => (
                        <Label
                            variant="plain"
                            key={type}
                            className="flex items-center gap-1"
                        >
                            <Checkbox
                                checked={
                                    choice.featTypes?.includes(type) ?? false
                                }
                                onCheckedChange={() =>
                                    onPatch({
                                        featTypes: toggleItem(
                                            choice.featTypes,
                                            type
                                        ),
                                    })
                                }
                            />
                            {t(`feats.types.${type}`)}
                        </Label>
                    ))}
                </div>
            )}
            {choice.kind === 'option' && (
                <FlagCheckbox
                    checked={!!choice.bindsAbility}
                    label={t('choices.fields.bindsAbility')}
                    onChange={(bindsAbility) => onPatch({ bindsAbility })}
                />
            )}
            <div className="space-y-2">
                {choice.kind === 'feat' && (
                    <p className="text-xs text-hud-muted">
                        {t('choices.fields.embeddedOptions')}
                    </p>
                )}
                <ChoiceOptionsEditor
                    campaignId={campaignId}
                    owner={owner}
                    value={choice.options ?? []}
                    onChange={(options) => onPatch({ options })}
                    classColumns={classColumns}
                    errors={errors}
                />
            </div>
        </>
    );
}
