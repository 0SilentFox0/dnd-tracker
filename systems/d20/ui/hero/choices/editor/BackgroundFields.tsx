import { useTranslations } from 'next-intl';
import { Check, Plus, X } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { CORE_ABILITY_SCORES } from '@/lib/constants/abilities';
import { cn } from '@/lib/utils';
import { toggleItem } from '@/lib/utils/common/collections';
import { skillAbility, type SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { D20_SKILL_KEYS } from '@/systems/d20/constants/skills';
import type { BackgroundFormData } from '@/systems/d20/types/backgrounds';

interface FieldProps {
    data: BackgroundFormData;
    patch: (next: Partial<BackgroundFormData>) => void;
}

const SKILL_GROUPS = CORE_ABILITY_SCORES.map(({ key }) => ({
    ability: key,
    skills: D20_SKILL_KEYS.filter((s) => skillAbility(s) === key),
})).filter((g) => g.skills.length > 0);

export function SkillsField({ data, patch }: FieldProps) {
    const t = useTranslations('backgrounds');

    const tg = useTranslations('gameTerms');

    const selected = D20_SKILL_KEYS.filter((s) =>
        data.skillProficiencies.includes(s)
    );

    const toggle = (skill: SkillKey) =>
        patch({
            skillProficiencies: toggleItem(data.skillProficiencies, skill),
        });

    return (
        <fieldset className="ds-span space-y-2">
            <legend>{t('form.skills')}</legend>
            <div className="flex flex-wrap items-center gap-2">
                {selected.map((skill) => (
                    <HudButton
                        key={skill}
                        aria-label={t('form.skillsRemove', {
                            skill: tg(`dndSkills.${skill}`),
                        })}
                        className="hud-body inline-flex h-8 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-hud-accent-fg shadow-[inset_0_0_0_1px_var(--color-hud-accent)]"
                        onClick={() => toggle(skill)}
                    >
                        {tg(`dndSkills.${skill}`)}
                        <X className="size-3" aria-hidden />
                    </HudButton>
                ))}
                {selected.length === 0 && (
                    <span className="text-sm text-hud-muted">
                        {t('form.skillsEmpty')}
                    </span>
                )}
                <Popover>
                    <PopoverTrigger asChild>
                        <Button type="button" variant="outline" size="sm">
                            <Plus />
                            {t('form.skillsAdd')}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 space-y-3 p-3">
                        {SKILL_GROUPS.map(({ ability, skills }) => (
                            <div
                                key={ability}
                                role="group"
                                aria-labelledby={`skills-group-${ability}`}
                                className="space-y-1"
                            >
                                <div
                                    id={`skills-group-${ability}`}
                                    className="hud-label"
                                >
                                    {tg(`abilities.${ability}.short`)}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                    {skills.map((skill) => {
                                        const on =
                                            data.skillProficiencies.includes(
                                                skill
                                            );

                                        return (
                                            <HudButton
                                                key={skill}
                                                aria-pressed={on}
                                                className={cn(
                                                    'hud-body inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm text-hud-muted hover:text-hud-ink',
                                                    on &&
                                                        'font-semibold text-hud-accent-fg'
                                                )}
                                                onClick={() => toggle(skill)}
                                            >
                                                {on && (
                                                    <Check
                                                        className="size-3"
                                                        aria-hidden
                                                    />
                                                )}
                                                {tg(`dndSkills.${skill}`)}
                                            </HudButton>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </PopoverContent>
                </Popover>
            </div>
        </fieldset>
    );
}

export function ToolsField({ data, patch }: FieldProps) {
    const t = useTranslations('backgrounds');

    return (
        <div className="space-y-2">
            <Label htmlFor="background-tools">{t('form.tools')}</Label>
            <Textarea
                id="background-tools"
                value={data.toolProficiencies.join('\n')}
                onChange={(e) =>
                    patch({
                        toolProficiencies: e.target.value.split('\n'),
                    })
                }
                onBlur={() =>
                    patch({
                        toolProficiencies: data.toolProficiencies
                            .map((s) => s.trim())
                            .filter(Boolean),
                    })
                }
            />
        </div>
    );
}
