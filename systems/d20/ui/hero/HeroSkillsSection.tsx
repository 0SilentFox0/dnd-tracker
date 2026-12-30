'use client';

import { useMemo } from 'react';

import { CharacterSkillsSection } from '@/components/characters/skills/CharacterSkillsSection';
import type { HeroSkillsSectionProps } from '@/components/systems/types';
import { D20_SKILLS } from '@/systems/d20/constants/skills';
import { useChoiceRefs, useSkillLedger } from '@/systems/d20/hooks/hero';
import { formChoicesState } from '@/systems/d20/rules/choices/state';

export function HeroSkillsSection({
    campaignId,
    form: { formData, abilityScores, skills },
    classMode,
}: HeroSkillsSectionProps) {
    const { choices } = formData;

    const { race, classes, level } = formData.basicInfo;

    const refs = useChoiceRefs(campaignId, race);

    const state = useMemo(
        () => formChoicesState({ choices, basicInfo: { classes } }),
        [choices, classes]
    );

    const ledger = useSkillLedger({
        campaignId,
        refs,
        state,
        classMode,
        level,
        scores: abilityScores.data,
        manual: skills.data.skills,
        setSkillLevel: skills.handlers.setSkillLevel,
    });

    return (
        <CharacterSkillsSection
            skills={skills}
            ledger={ledger}
            list={D20_SKILLS}
        />
    );
}
