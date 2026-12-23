'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';

import { FeatsBlock } from '../hero/FeatsBlock';
import { RacePassive } from '../hero/RacePassive';
import { SheetEffectsList } from '../hero/SheetEffectsList';
import { ClassLevelUpDialog } from '../level-up/ClassLevelUpDialog';
import type { ClassLevelUpProps } from '../level-up/LevelUpAction';
import {
    BackgroundSection,
    CharacterPath,
    ClassesHeader,
    ClassSection,
    SpellPicksNudge,
} from '../path';
import { useProfile } from '../ProfileContext';
import { ChargesList } from '../rest/ChargesList';

import { systemUiOf } from '@/components/systems';
import { Presence } from '@/components/ui/presence';
import { useLastDefined } from '@/lib/hooks/common';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { classSectionOpen } from '@/lib/utils/characters/classes/path';

const ChoicesDialog = dynamic(() => import('../level-up/ChoicesDialog'), {
    ssr: false,
});

export function SkillsTab({
    manage = false,
    classLevelUp,
}: {
    manage?: boolean;
    classLevelUp?: ClassLevelUpProps;
}) {
    const { campaignId, characterId, sheet } = useProfile();

    const { system, ready } = useCampaignSystem(campaignId, sheet.system);

    const ui = systemUiOf(system.key, system.modules);

    const [choices, setChoices] = useState<{ startAt?: string } | null>(null);

    const shownChoices = useLastDefined(choices);

    const [addingClass, setAddingClass] = useState(false);

    const names = Object.fromEntries([
        ...sheet.spells.map((sp) => [sp.id, sp.name]),
        ...(sheet.choices?.feats ?? []).map((f) => [f.id, f.name]),
    ]);

    const openChoices = (pickKey?: string) => setChoices({ startAt: pickKey });

    const actions = sheet.choices?.canEdit
        ? { onPick: openChoices }
        : undefined;

    return (
        <div className="space-y-4">
            <SpellPicksNudge onPick={actions && (() => openChoices())} />
            {sheet.classProgression && sheet.classProgression.length > 0 ? (
                <BackgroundSection
                    background={sheet.choices?.background}
                    canEdit={!!sheet.choices?.canEdit}
                    onOpen={openChoices}
                />
            ) : null}
            {sheet.classProgression && sheet.classProgression.length > 0 ? (
                <ClassesHeader
                    progressions={sheet.classProgression}
                    maxLevel={sheet.maxLevel}
                    onAddClass={
                        classLevelUp ? () => setAddingClass(true) : undefined
                    }
                />
            ) : null}
            {sheet.classProgression?.map((progression) => (
                <ClassSection
                    key={progression.classId}
                    progression={progression}
                    defaultOpen={classSectionOpen(
                        sheet.classProgression ?? [],
                        progression
                    )}
                >
                    <CharacterPath
                        progression={progression}
                        actions={actions}
                        names={names}
                    />
                </ClassSection>
            ))}
            <Presence show={!!classLevelUp && addingClass}>
                {(open) =>
                    classLevelUp && (
                        <ClassLevelUpDialog
                            open={open}
                            onOpenChange={setAddingClass}
                            startNew
                            {...classLevelUp}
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
            <FeatsBlock />
            <RacePassive />
            <SheetEffectsList />
            <ChargesList />
            {ready &&
                ui.sheet?.pathPanels?.map((Panel, i) => (
                    <Panel key={i} manage={manage} />
                ))}
        </div>
    );
}
