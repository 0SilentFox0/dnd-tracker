import { useTranslations } from 'next-intl';

import { SkillsLedger } from './SkillsLedger';

import { HudSection } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import { skillLevelOf } from '@/lib/utils/characters/skills';
import type { SkillLedgerView } from '@/lib/utils/characters/skills/ledger';
import type { SystemSkill } from '@/lib/utils/rules/systems/skill-keys';

interface CharacterSkillsSectionProps {
    skills: CharacterFormBindings['skills'];
    ledger?: { view: SkillLedgerView | null; cycle?: (skill: string) => void };
    /** `sheet.skills` of the campaign's system, the list without a ledger */
    list?: readonly SystemSkill[];
}

export function CharacterSkillsSection({
    skills: skillsGroup,
    ledger,
    list = [],
}: CharacterSkillsSectionProps) {
    const t = useTranslations('characters.form.sections');

    const tg = useTranslations('gameTerms');

    const {
        data: { savingThrows, skills },
        handlers,
        classSaves,
    } = skillsGroup;

    return (
        <div className="w-full space-y-5">
            <HudSection panel title={t('savingThrows')}>
                <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                    {ABILITY_KEYS.map((ability) => {
                        const fromClass = classSaves.includes(ability);

                        return (
                            <Label
                                variant="plain"
                                key={ability}
                                className="flex h-11 cursor-pointer items-center gap-3 border-b border-hud-line/60"
                            >
                                <Checkbox
                                    checked={
                                        fromClass ||
                                        savingThrows[ability] ||
                                        false
                                    }
                                    disabled={fromClass}
                                    onCheckedChange={() =>
                                        handlers.toggleSavingThrow(ability)
                                    }
                                    className="rounded-sm"
                                />
                                <span className="text-sm">
                                    {tg(`abilities.${ability}.label`)}
                                </span>
                                {fromClass && (
                                    <span className="text-xs text-muted-foreground">
                                        {t('fromClass')}
                                    </span>
                                )}
                            </Label>
                        );
                    })}
                </div>
            </HudSection>

            {ledger?.view ? (
                <SkillsLedger view={ledger.view} onCycle={ledger.cycle} />
            ) : (
                <HudSection panel title={t('skills')}>
                    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                        {list.map(({ id: skill }) => (
                            <Label
                                variant="plain"
                                key={skill}
                                className="flex h-11 cursor-pointer items-center gap-3 border-b border-hud-line/60"
                            >
                                <Checkbox
                                    checked={!!skillLevelOf(skills[skill])}
                                    onCheckedChange={() =>
                                        handlers.toggleSkill(skill)
                                    }
                                    className="rounded-sm"
                                />
                                <span className="text-sm">
                                    {tg(`dndSkills.${skill}`)}
                                </span>
                            </Label>
                        ))}
                    </div>
                </HudSection>
            )}
        </div>
    );
}
