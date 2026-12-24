'use client';

import { useTranslations } from 'next-intl';

import { skillName, specName } from './skill-label';

import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { cn } from '@/lib/utils';
import type { SkillPick } from '@/systems/wfrp/hooks/useSkillPick';
import { type SkillDef, skillDef } from '@/systems/wfrp/rules/skills/catalog';

export function SkillPickFields({
    pick,
    skills,
    texts,
    className,
}: {
    pick: SkillPick;
    skills: readonly SkillDef[];
    texts: { skill: string; spec: string; specPlaceholder?: string };
    className?: string;
}) {
    const tg = useTranslations('gameTerms');

    const def = skillDef(pick.skill);

    const { skill, spec, specPlaceholder = spec } = texts;

    return (
        <>
            <SelectField
                aria-label={skill}
                value={pick.skill}
                onValueChange={pick.pickSkill}
                options={skills.map((s) => ({
                    value: s.key,
                    label: skillName(tg, s.key),
                }))}
                placeholder={skill}
                triggerClassName={cn(className, 'w-full')}
            />
            {def?.spec === 'fixed' && (
                <SelectField
                    aria-label={spec}
                    value={pick.spec}
                    onValueChange={pick.setSpec}
                    options={(def.specs ?? []).map((s) => ({
                        value: s,
                        label: specName(tg, def.key, s),
                    }))}
                    placeholder={specPlaceholder}
                    triggerClassName={cn(className, 'w-full')}
                />
            )}
            {def?.spec === 'open' && (
                <Input
                    className={className}
                    aria-label={spec}
                    placeholder={specPlaceholder}
                    value={pick.spec}
                    onChange={(e) => pick.setSpec(e.target.value)}
                />
            )}
        </>
    );
}
