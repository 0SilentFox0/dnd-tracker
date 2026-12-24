'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';

import { BackgroundSection } from './BackgroundSection';
import { CharacterPath } from './CharacterPath';
import { ClassesHeader } from './ClassesHeader';
import { ClassSection } from './ClassSection';
import { SpellPicksNudge } from './SpellPicksNudge';

import { useProfile } from '@/components/character-profile/ProfileContext';
import type { HeroPathTabProps } from '@/components/systems/types';
import { Presence } from '@/components/ui/presence';
import { useLastDefined } from '@/lib/hooks/common';
import { classSectionOpen } from '@/systems/d20/rules/classes/path';
import { ClassLevelUpDialog } from '@/systems/d20/ui/hero/level-up/ClassLevelUpDialog';

const ChoicesDialog = dynamic(() => import('../level-up/ChoicesDialog'), {
    ssr: false,
});

export function PathTab({ levelUp }: HeroPathTabProps) {
    const { campaignId, characterId, sheet } = useProfile();

    const [choices, setChoices] = useState<{ startAt?: string } | null>(null);

    const shownChoices = useLastDefined(choices);

    const [addingClass, setAddingClass] = useState(false);

    const progressions = sheet.classProgression ?? [];

    const names = Object.fromEntries([
        ...sheet.spells.map((sp) => [sp.id, sp.name]),
        ...(sheet.choices?.feats ?? []).map((f) => [f.id, f.name]),
    ]);

    const openChoices = (pickKey?: string) => setChoices({ startAt: pickKey });

    const actions = sheet.choices?.canEdit
        ? { onPick: openChoices }
        : undefined;

    return (
        <>
            <SpellPicksNudge onPick={actions && (() => openChoices())} />
            {progressions.length > 0 && (
                <>
                    <BackgroundSection
                        background={sheet.choices?.background}
                        canEdit={!!sheet.choices?.canEdit}
                        onOpen={openChoices}
                    />
                    <ClassesHeader
                        progressions={progressions}
                        maxLevel={sheet.maxLevel ?? 0}
                        onAddClass={
                            levelUp ? () => setAddingClass(true) : undefined
                        }
                    />
                </>
            )}
            {progressions.map((progression) => (
                <ClassSection
                    key={progression.classId}
                    progression={progression}
                    defaultOpen={classSectionOpen(progressions, progression)}
                >
                    <CharacterPath
                        progression={progression}
                        actions={actions}
                        names={names}
                    />
                </ClassSection>
            ))}
            <Presence show={!!levelUp && addingClass}>
                {(open) =>
                    levelUp && (
                        <ClassLevelUpDialog
                            open={open}
                            onOpenChange={setAddingClass}
                            startNew
                            {...levelUp}
                        />
                    )
                }
            </Presence>
            <Presence show={!!choices}>
                {(open) =>
                    shownChoices && (
                        <ChoicesDialog
                            open={open}
                            onOpenChange={(o) => !o && setChoices(null)}
                            campaignId={campaignId}
                            characterId={characterId}
                            startAt={shownChoices.startAt}
                            canCreateBackground={sheet.viewer.isDM}
                        />
                    )
                }
            </Presence>
        </>
    );
}
