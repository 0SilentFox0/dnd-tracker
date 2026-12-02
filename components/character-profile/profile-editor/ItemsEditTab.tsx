import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import type { EditorState, SystemUi } from './types';

import { CharacterArtifactsSection } from '@/components/characters/artifacts/CharacterArtifactsSection';
import { HudSection } from '@/components/hud/form';

export function ItemsEditTab({
    state,
    ui: Ui,
    campaignId,
    characterId,
}: {
    state: EditorState;
    ui: SystemUi;
    campaignId: string;
    characterId: string;
}) {
    const t = useTranslations('characterProfile');

    const { sheet } = useProfile();

    const { equipped, setEquipped, artifacts } = state.editor;

    return (
        <div className="space-y-5">
            <HudSection title={t('tabs.things')}>
                <CharacterArtifactsSection
                    campaignId={campaignId}
                    characterId={characterId}
                    equipped={equipped}
                    artifacts={artifacts.map((a) => ({
                        id: a.id,
                        name: a.name,
                        slot: a.slot ?? 'item',
                        icon: a.icon ?? null,
                        modifiers: a.modifiers,
                    }))}
                    holders={state.holders}
                    onEquippedChange={setEquipped}
                />
            </HudSection>
            {Ui.sheet?.itemSections?.map((Section, i) => (
                <Section key={i} sheet={sheet} variant="editor" />
            ))}
        </div>
    );
}
