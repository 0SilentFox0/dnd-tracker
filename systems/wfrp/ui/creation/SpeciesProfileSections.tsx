'use client';

import { useTranslations } from 'next-intl';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/constants';
import type { SpeciesProfile } from '@/systems/wfrp/rules/creation';

interface SectionProps {
    profile: SpeciesProfile;
    edit(patch: Partial<SpeciesProfile>): void;
}

const csv = (value: string) =>
    value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);

function NumberField({
    label,
    profile,
    edit,
    field,
    min,
    max,
}: SectionProps & {
    label: string;
    field: 'move' | 'fate' | 'extraWounds' | 'randomTalentCount';
    min: number;
    max: number;
}) {
    return (
        <FormField label={label}>
            <BoundedNumberInput
                aria-label={label}
                className="min-h-11"
                value={profile[field]}
                min={min}
                max={max}
                onCommit={(v) => edit({ [field]: v })}
            />
        </FormField>
    );
}

export function ProfileModsSection({ profile, edit }: SectionProps) {
    const t = useTranslations('wfrpCreation.editor');

    const tg = useTranslations('gameTerms.characteristics');

    return (
        <section aria-label={t('mods')} className="space-y-2">
            <h3 className="text-sm font-semibold">{t('mods')}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {CHARACTERISTIC_KEYS.map((key) => (
                    <FormField key={key} label={tg(`${key}.short`)}>
                        <BoundedNumberInput
                            aria-label={tg(`${key}.label`)}
                            className="min-h-11 text-center"
                            value={profile.mods[key] ?? 0}
                            min={-20}
                            max={20}
                            onCommit={(v) =>
                                edit({
                                    mods: { ...profile.mods, [key]: v },
                                })
                            }
                        />
                    </FormField>
                ))}
            </div>
        </section>
    );
}

export function ProfileNumbers({ profile, edit }: SectionProps) {
    const t = useTranslations('wfrpCreation.editor');

    return (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <NumberField
                label={t('move')}
                field="move"
                min={1}
                max={12}
                profile={profile}
                edit={edit}
            />
            <NumberField
                label={t('fate')}
                field="fate"
                min={0}
                max={9}
                profile={profile}
                edit={edit}
            />
            <FormField label={t('fortune')}>
                <BoundedNumberInput
                    aria-label={t('fortune')}
                    className="min-h-11"
                    value={profile.fortune ?? profile.fate}
                    min={0}
                    max={9}
                    onCommit={(v) => edit({ fortune: v })}
                />
            </FormField>
            <NumberField
                label={t('extraWounds')}
                field="extraWounds"
                min={0}
                max={3}
                profile={profile}
                edit={edit}
            />
            <NumberField
                label={t('randomTalentCount')}
                field="randomTalentCount"
                min={0}
                max={5}
                profile={profile}
                edit={edit}
            />
        </div>
    );
}

export function SkillPicksSection({ profile, edit }: SectionProps) {
    const t = useTranslations('wfrpCreation.editor');

    return (
        <section aria-label={t('skillPicks')} className="space-y-2">
            <h3 className="text-sm font-semibold">{t('skillPicks')}</h3>
            <div className="grid gap-2 sm:grid-cols-[6rem_1fr]">
                <FormField label={t('skillPicksCount')}>
                    <BoundedNumberInput
                        aria-label={t('skillPicksCount')}
                        className="min-h-11"
                        value={profile.skillPicks?.count ?? 0}
                        min={0}
                        max={10}
                        onCommit={(v) =>
                            edit({
                                skillPicks: {
                                    options: profile.skillPicks?.options ?? [],
                                    count: v,
                                },
                            })
                        }
                    />
                </FormField>
                <FormField label={t('skillPicksOptions')}>
                    <Input
                        aria-label={t('skillPicksOptions')}
                        className="min-h-11"
                        defaultValue={(profile.skillPicks?.options ?? []).join(
                            ', '
                        )}
                        onBlur={(e) =>
                            edit({
                                skillPicks: {
                                    count: profile.skillPicks?.count ?? 0,
                                    options: csv(e.target.value),
                                },
                            })
                        }
                    />
                </FormField>
            </div>
            <FormField label={t('languages')}>
                <Input
                    aria-label={t('languages')}
                    className="min-h-11"
                    defaultValue={(profile.languages ?? []).join(', ')}
                    onBlur={(e) => edit({ languages: csv(e.target.value) })}
                />
            </FormField>
        </section>
    );
}

export function ProfileTalentsSection({
    profile,
    edit,
    featNames,
    featOptions,
}: SectionProps & {
    featNames(id: string): string;
    featOptions: { value: string; label: string }[];
}) {
    const t = useTranslations('wfrpCreation.editor');

    return (
        <section aria-label={t('talents')} className="space-y-2">
            <h3 className="text-sm font-semibold">{t('talents')}</h3>
            <ul className="flex flex-wrap gap-2">
                {profile.talents.map((id) => (
                    <li
                        key={id}
                        className="flex items-center gap-1 rounded-lg border border-hud-line pl-3 text-sm"
                    >
                        {featNames(id)}
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`${t('removeTalent')}: ${featNames(id)}`}
                            onClick={() =>
                                edit({
                                    talents: profile.talents.filter(
                                        (f) => f !== id
                                    ),
                                })
                            }
                        >
                            ×
                        </Button>
                    </li>
                ))}
            </ul>
            <SelectField
                aria-label={t('talentsPlaceholder')}
                value=""
                onValueChange={(id) =>
                    id &&
                    !profile.talents.includes(id) &&
                    edit({ talents: [...profile.talents, id] })
                }
                options={featOptions.filter(
                    (o) => !profile.talents.includes(o.value)
                )}
                placeholder={t('talentsPlaceholder')}
                triggerClassName="min-h-11 w-full"
            />
        </section>
    );
}
