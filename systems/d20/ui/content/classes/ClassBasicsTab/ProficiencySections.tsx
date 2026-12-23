'use client';

import { useTranslations } from 'next-intl';

import { Checkbox } from '@/components/ui/checkbox';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/i18n/use-translator';
import { toggleItem } from '@/lib/utils/common/collections';
import { D20_SKILLS } from '@/systems/d20/constants/skills';
import type { ClassFormData } from '@/types/classes';

interface Props {
    data: ClassFormData;
    patch: (next: Partial<ClassFormData>) => void;
}

function ListInput({
    id,
    label,
    value,
    onChange,
}: {
    id: string;
    label: string;
    value: string[];
    onChange: (next: string[]) => void;
}) {
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            <CommaListInput id={id} value={value} onChange={onChange} />
        </div>
    );
}

export function SavingThrowsField({ data, patch }: Props) {
    const t = useTranslations();

    const tg = useTranslator('gameTerms');

    return (
        <fieldset className="ds-span space-y-2">
            <legend className="text-sm font-medium">
                {t('classes.basics.savingThrows')}
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ABILITY_KEYS.map((key) => (
                    <Label
                        variant="plain"
                        key={key}
                        className="flex items-center gap-2 text-sm"
                    >
                        <Checkbox
                            checked={data.savingThrows.includes(key)}
                            onCheckedChange={() =>
                                patch({
                                    savingThrows: toggleItem(
                                        data.savingThrows,
                                        key
                                    ),
                                })
                            }
                        />
                        {tg(`abilities.${key}.label`)}
                    </Label>
                ))}
            </div>
        </fieldset>
    );
}

export function ProficiencyLists({ data, patch }: Props) {
    const t = useTranslations();

    return (
        <>
            <ListInput
                id="class-armor"
                label={t('classes.basics.armor')}
                value={data.proficiencies.armor}
                onChange={(armor) =>
                    patch({ proficiencies: { ...data.proficiencies, armor } })
                }
            />
            <ListInput
                id="class-weapons"
                label={t('classes.basics.weapons')}
                value={data.proficiencies.weapons}
                onChange={(weapons) =>
                    patch({ proficiencies: { ...data.proficiencies, weapons } })
                }
            />
            <Label
                variant="plain"
                className="ds-span flex items-center gap-2 text-sm"
            >
                <Checkbox
                    checked={data.proficiencies.half === true}
                    onCheckedChange={(checked) =>
                        patch({
                            proficiencies: {
                                ...data.proficiencies,
                                half: checked === true,
                            },
                        })
                    }
                />
                {t('classes.basics.halfProficiency')}
            </Label>
            <ListInput
                id="class-tools"
                label={t('classes.basics.tools')}
                value={data.proficiencies.tools}
                onChange={(tools) =>
                    patch({ proficiencies: { ...data.proficiencies, tools } })
                }
            />
        </>
    );
}

export function SkillChoicesFields({ data, patch }: Props) {
    const t = useTranslations();

    return (
        <>
            <div className="ds-span space-y-2">
                <Label htmlFor="class-skill-count">
                    {t('classes.basics.skillCount')}
                </Label>
                <Input
                    id="class-skill-count"
                    type="number"
                    min={0}
                    max={18}
                    value={data.skillChoices.count}
                    onChange={(e) =>
                        patch({
                            skillChoices: {
                                ...data.skillChoices,
                                count: Math.max(0, Number(e.target.value) || 0),
                            },
                        })
                    }
                    className="w-24"
                />
            </div>

            <fieldset className="ds-span space-y-2">
                <legend className="text-sm font-medium">
                    {t('classes.basics.skillList')}
                </legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {D20_SKILLS.map(({ id: skill }) => (
                        <Label
                            variant="plain"
                            key={skill}
                            className="flex items-center gap-2 text-sm"
                        >
                            <Checkbox
                                checked={data.skillChoices.from.includes(skill)}
                                onCheckedChange={() =>
                                    patch({
                                        skillChoices: {
                                            ...data.skillChoices,
                                            from: toggleItem(
                                                data.skillChoices.from,
                                                skill
                                            ),
                                        },
                                    })
                                }
                            />
                            {t(`gameTerms.dndSkills.${skill}`)}
                        </Label>
                    ))}
                </div>
            </fieldset>
        </>
    );
}
