'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { LoadingState } from '@/components/common/states';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useCharacter } from '@/lib/hooks/characters';
import { useChoiceRefs } from '@/systems/d20/hooks/hero';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { ChoiceWizard } from '@/systems/d20/ui/hero/choices/picker/ChoiceWizard';

interface ChoicesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
    characterId: string;
    startAt?: string;
    canCreateBackground?: boolean;
}

export default function ChoicesDialog({
    open,
    onOpenChange,
    campaignId,
    characterId,
    startAt,
    canCreateBackground,
}: ChoicesDialogProps) {
    const t = useTranslations('characterProfile.choices');

    const { data: character } = useCharacter(campaignId, characterId);

    const classesEnabled = !!useCampaignRules(campaignId).data?.classes.enabled;

    const refs = useChoiceRefs(campaignId, character?.race ?? '', {
        enabled: open,
    });

    const state = useMemo(
        () => (character ? choicesStateOf(character) : null),
        [character]
    );

    const hero = useMemo(
        () =>
            character && state
                ? {
                      level: character.level,
                      scores: {
                          strength: character.strength,
                          dexterity: character.dexterity,
                          constitution: character.constitution,
                          intelligence: character.intelligence,
                          wisdom: character.wisdom,
                          charisma: character.charisma,
                      },
                      skills: character.skills,
                      classMode: classesEnabled && state.classes.length > 0,
                  }
                : null,
        [character, state, classesEnabled]
    );

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={onOpenChange}
            title={t('title')}
            size="lg"
        >
            {!hero || !state || !refs.ready ? (
                <LoadingState count={3} label={t('loadingHero')} />
            ) : (
                <ChoiceWizard
                    campaignId={campaignId}
                    characterId={characterId}
                    initial={state}
                    refs={refs}
                    options={{ startAt, canCreateBackground }}
                    hero={hero}
                    actions={{ onClose: () => onOpenChange(false) }}
                />
            )}
        </ResponsiveDialog>
    );
}
