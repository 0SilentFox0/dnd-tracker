// Core kit for the UI and hooks of systems: every core hook they read.
export {
    abilitySaveError,
    useAbilityText,
    useAbilityValidity,
} from '@/lib/hooks/abilities';
export {
    artifactKeys,
    useArtifactRefs,
    useArtifactsList,
} from '@/lib/hooks/artifacts';
export { isSystemActionPending, useBattleRules, useBattleSceneActions, useBattleSceneData, useBattleSceneStatus, useSpellBook, useUnseenPlace } from '@/lib/hooks/battle';
export { battleKeys } from '@/lib/hooks/battles';
export {
    HERO_LEVELS,
    type RulesFormState,
    useCampaignMembers,
    useCampaignRules,
    useRemoveCustomCondition,
} from '@/lib/hooks/campaigns';
export {
    characterKeys,
    type CharacterQuizView,
    characterWriteKeys,
    draftPortraitsQuery,
    type HeroStory,
    levelUpInvalidateKeys,
    type RollStep,
    type SendHero,
    type StoryAppearance,
    type StoryFields,
    type StoryQuizView,
    useAlignmentLabel,
    useArchetypeOptions,
    useCharacter,
    useCharacterQuiz,
    useCharacters,
    useCharacterSheet,
    useDmQuiz,
    useDraftPortraits,
    useFirstOption,
    useHeroStory,
    useQuizLeaveGuard,
    useRollReveal,
    useStash,
    useStoryIdentity,
    useStoryQuiz,
    useUpdateCharacter,
} from '@/lib/hooks/characters';
export { useHasSourceNotes } from '@/lib/hooks/compendium-import';
export { useFeats } from '@/lib/hooks/feats';
export { raceProfileKeys, useRaces } from '@/lib/hooks/races';
export {
    useSpellFacts,
    useSpellGroupActions,
    useSpellGroups,
    useSpellRefs,
    useSpells,
    useSpellsByIds,
} from '@/lib/hooks/spells';
export { useRuleSystem } from '@/lib/hooks/systems';
export { useText } from '@/lib/i18n/react/use-text';
export { useTranslator } from '@/lib/i18n/react/use-translator';
export { SeedQuery } from '@/lib/providers/prefetched-query-client';
export {
    ENTITY_STALE_MS,
    REFERENCE_STALE_MS,
} from '@/lib/providers/query-provider';
export { editPatch, fieldFingerprint } from '@/lib/utils/content/edit-patch';
