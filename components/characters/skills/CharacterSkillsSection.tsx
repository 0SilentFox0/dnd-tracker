import { useTranslations } from 'next-intl';

import { SkillsLedger } from './SkillsLedger';

import { HudSection } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { DND_SAVING_THROWS, DND_SKILLS } from '@/lib/constants/skills';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import { skillLevelOf } from '@/lib/utils/characters/skills';
import type { SkillLedgerView } from '@/lib/utils/characters/skills/view';

interface CharacterSkillsSectionProps {
    skills: CharacterFormBindings['skills'];
    ledger?: { view: SkillLedgerView | null; cycle?: (skill: string) => void };
    part?: 'saves' | 'skills';
    bare?: boolean;
}

export function CharacterSkillsSection({
    skills: skillsGroup,
    ledger,
    part,
    bare,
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
            {part !== 'skills' && (
                <HudSection panel title={bare ? undefined : t('savingThrows')}>
                    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                        {DND_SAVING_THROWS.map((ability) => {
                            const fromClass = classSaves.includes(ability);

                            return (
                                <Label
                                    variant="plain"
                                    key={ability}
                                    className="flex h-[var(--row-h,2.75rem)] cursor-pointer items-center gap-3 border-b border-hud-line/60"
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
            )}

            {part === 'saves' ? null : ledger?.view ? (
                <SkillsLedger
                    view={ledger.view}
                    onCycle={ledger.cycle}
                    bare={bare}
                />
            ) : (
                <HudSection panel title={bare ? undefined : t('skills')}>
                    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                        {DND_SKILLS.map((skill) => (
                            <Label
                                variant="plain"
                                key={skill}
                                className="flex h-[var(--row-h,2.75rem)] cursor-pointer items-center gap-3 border-b border-hud-line/60"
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
