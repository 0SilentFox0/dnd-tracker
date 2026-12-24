import { CharacterChoicesPanel } from './CharacterChoicesPanel';

import { useProfile } from '@/components/character-profile/ProfileContext';
import type { HeroChoicesSectionProps } from '@/components/systems/types';
import { useCampaignRules } from '@/lib/hooks/systems-kit';

export function ChoicesSection({ formData, onSaved }: HeroChoicesSectionProps) {
    const { campaignId, characterId } = useProfile();

    const classesEnabled = !!useCampaignRules(campaignId).data?.classes.enabled;

    const { basicInfo, abilityScores, skills, choices } = formData;

    const classes = (basicInfo.classes ?? []).filter((e) => e.classId);

    return (
        <CharacterChoicesPanel
            campaignId={campaignId}
            characterId={characterId}
            initial={{
                backgroundId: choices?.backgroundId,
                backgroundChoices: choices?.backgroundChoices,
                backgroundFeatPicks: choices?.backgroundFeatPicks,
                raceChoices: choices?.raceChoices ?? {},
                feats: choices?.feats ?? [],
                classes,
            }}
            hero={{
                race: basicInfo.race,
                level: basicInfo.level,
                scores: abilityScores,
                skills: skills.skills,
                classMode: classesEnabled && classes.length > 0,
            }}
            onSaved={onSaved}
        />
    );
}
