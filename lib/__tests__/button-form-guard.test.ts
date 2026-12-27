import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type Entry = { guard: string } | { reason: string };

const PART_OF_GUARDED = 'fields of a form guarded where it is saved';

const ONE_FIELD = 'one short field, nothing is stored before the button';

const CREDENTIALS = 'sign-in fields, never kept';

const SHORT_DIALOG = 'a modal dialog of short fields, reopened in seconds';

const self = (file: string): [string, Entry] => [file, { guard: file }];

const guardedBy = (file: string, guard: string): [string, Entry] => [
    file,
    { guard },
];

const because = (reason: string, ...files: string[]): [string, Entry][] =>
    files.map((file) => [file, { reason }]);

/** Every form that writes only on a button: who asks before the typed text is left, or why nobody does */
const FORMS: Record<string, Entry> = Object.fromEntries([
    guardedBy(
        'app/(app)/feedback/feedback-client.tsx',
        'lib/hooks/feedback/useFeedbackForm.ts'
    ),
    guardedBy(
        'components/artifacts/form/ArtifactForm.tsx',
        'lib/hooks/artifacts/form/useArtifactForm.ts'
    ),
    guardedBy(
        'components/battle/setup/form/BattleSetupForm.tsx',
        'lib/hooks/battles/setup/useBattleForm.ts'
    ),
    self('components/campaigns/NewCampaignForm.tsx'),
    guardedBy(
        'components/character-profile/ProfileEditor.tsx',
        'lib/hooks/characters/editor/useProfileEditor.ts'
    ),
    guardedBy(
        'components/characters/quiz/DmQuizView.tsx',
        'lib/hooks/characters/quiz/useDmQuiz.ts'
    ),
    self('components/characters/review/ReviewActions.tsx'),
    guardedBy(
        'components/feats/FeatForm.tsx',
        'lib/hooks/feats/useFeatForm.ts'
    ),
    self('components/quests/QuestEditor.tsx'),
    guardedBy(
        'components/races/RaceEditForm.tsx',
        'lib/hooks/races/form/useRaceForm.ts'
    ),
    guardedBy(
        'components/scenario/editor/acquaintance/AcquaintanceForm.tsx',
        'components/scenario/editor/acquaintance/AcquaintanceEditBody.tsx'
    ),
    guardedBy(
        'components/scenario/editor/inspector/PagePropertiesForm.tsx',
        'components/scenario/editor/ScenarioEditor.tsx'
    ),
    guardedBy(
        'components/spells/form/forms/SpellFormBody.tsx',
        'components/spells/form/forms/SpellEditForm.tsx'
    ),
    guardedBy(
        'components/spells/groups/SpellGroupForm.tsx',
        'lib/hooks/spells/groups/useSpellGroupForm.ts'
    ),
    guardedBy(
        'components/units/form/UnitFormPage.tsx',
        'lib/hooks/units/form/useUnitEditForm.ts'
    ),
    guardedBy(
        'components/world/notes/WorldNotesPanel.tsx',
        'lib/hooks/world/useNotesPanel.ts'
    ),
    guardedBy(
        'systems/artifactsets/ui/content/ArtifactSetForm.tsx',
        'systems/artifactsets/hooks/useArtifactSetForm.ts'
    ),
    guardedBy(
        'systems/d20/ui/content/backgrounds/BackgroundForm/index.tsx',
        'systems/d20/hooks/backgrounds/useBackgroundForm.ts'
    ),
    guardedBy(
        'systems/d20/ui/content/classes/ClassForm.tsx',
        'systems/d20/hooks/classes/useClassForm.ts'
    ),
    guardedBy(
        'systems/d20/ui/hero/quiz/player/PlayerQuizForm.tsx',
        'systems/d20/hooks/hero/quiz/usePlayerQuiz.ts'
    ),
    guardedBy(
        'systems/skilltrees/ui/content/main-skills/MainSkillEditForm.tsx',
        'systems/skilltrees/hooks/useMainSkillForm.ts'
    ),
    guardedBy(
        'systems/skilltrees/ui/content/skills/form/SkillCreateForm.tsx',
        'systems/skilltrees/hooks/useSkillForm.ts'
    ),
    guardedBy(
        'systems/wfrpcareers/ui/careers/CareerForm.tsx',
        'systems/wfrpcareers/hooks/useCareerForm.ts'
    ),
    guardedBy(
        'systems/wfrpcreation/ui/WfrpDraftForm.tsx',
        'systems/wfrpcreation/hooks/useWfrpDraftForm.ts'
    ),
    ...because(
        CREDENTIALS,
        'components/auth/AuthScreens.tsx',
        'components/auth/NewPasswordForm.tsx',
        'components/auth/SignUpCard.tsx'
    ),
    ...because(
        PART_OF_GUARDED,
        'components/abilities/recipes/RecipeParamsStep.tsx',
        'components/rules/builder/SubgroupPanel.tsx'
    ),
    ...because(
        ONE_FIELD,
        'components/ai/settings/ApiTokenForm.tsx',
        'components/battle/setup/map/SaveToLibraryButton.tsx',
        'components/show/editor/workspace/SlideUrlDialog.tsx',
        'components/soundboard/library/PresetList.tsx',
        'systems/skilltrees/ui/content/skill-tree/editor/AddBranchSheet.tsx'
    ),
    ...because('a chat line', 'components/ai/assistant/AssistantWorkspace.tsx'),
    ...because('a search box', 'components/rules/RulesBook.tsx'),
    ...because(
        'numbers edited in place on the sheet',
        'components/character-profile/sheet/SheetVitals.tsx'
    ),
    ...because(
        'clicked choices, no typed text',
        'components/character-profile/magic/PrepareCopies.tsx',
        'systems/d20/ui/battle/crit-choice/CritChoiceDialog.tsx',
        'systems/d20/ui/hero/level-up/ClassLevelUpDialog.tsx'
    ),
    ...because(
        'the shell of the dialogs listed below',
        'components/common/dialogs/FormDialog.tsx'
    ),
    self('components/character-profile/stash/ItemDialog.tsx'),
    self('components/world/travel/SessionFormDialog.tsx'),
    ...because(
        SHORT_DIALOG,
        'components/battle/dm/ConditionsDialog.tsx',
        'components/battle/dm/dialogs/AddParticipantDialog.tsx',
        'components/battle/modes/maze/dialogs/MazeGenerateDialog.tsx',
        'components/battle/modes/maze/dialogs/MazeReshuffleDialog.tsx',
        'components/campaigns/templates/SaveAsTemplateDialog.tsx',
        'components/character-profile/rest/ResourcesDialog.tsx',
        'components/character-profile/stash/MoneyDialog.tsx',
        'components/character-profile/tokens/AddTokenDialog.tsx',
        'components/common/dialogs/NameOnlyCreateDialog.tsx',
        'components/maps/CreateMapDialog.tsx',
        'components/music/AddYoutubeTrackDialog.tsx',
        'components/music/EditTrackDialog.tsx',
        'components/music/PlaylistNameDialog.tsx',
        'components/races/CreateRaceDialog.tsx',
        'components/scenario/CreateScenarioPageDialog.tsx',
        'components/show/editor/GenerateSlideDialog.tsx',
        'components/show/editor/NewDeckDialog.tsx',
        'components/spells/dialogs/CreateSpellGroupDialog.tsx',
        'components/terrain/shared/GenerateTerrainDialog.tsx',
        'components/units/list/UnitGroupDialog.tsx',
        'components/world/editor/maps/NewWorldMapDialog.tsx',
        'systems/d20/ui/hero/choices/picker/CustomBackgroundDialog.tsx',
        'systems/skilltrees/ui/content/main-skills/CreateMainSkillDialog.tsx',
        'systems/wfrp/ui/SystemConditionsDialog.tsx'
    ),
]);

const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8');

const sources = (dir: string): string[] =>
    readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap(
        (entry) => {
            const path = `${dir}/${entry.name}`;

            if (entry.isDirectory())
                return entry.name === '__tests__' ? [] : sources(path);

            return entry.name.endsWith('.tsx') ? [path] : [];
        }
    );

// the two shells render no form of their own
const SHELLS = [
    'components/hud/form/HudForm.tsx',
    'components/common/skeleton/FormPageSkeleton.tsx',
];

const forms = ['app', 'components', 'systems']
    .flatMap(sources)
    .filter((file) => /<(form|HudForm|FormDialog)\b/.test(read(file)))
    .filter((file) => !SHELLS.includes(file));

const guards = Object.entries(FORMS).flatMap(([form, entry]) =>
    'guard' in entry ? [[form, entry.guard]] : []
);

describe('forms that save on a button', () => {
    it('are each guarded or listed with a reason', () => {
        expect(Object.keys(FORMS).sort()).toEqual(forms.sort());
    });

    it.each(guards)('%s asks before the text is left', (_form, guard) => {
        expect(read(guard)).toMatch(
            /use(UnsavedChangesGuard|FormGuard|GuardedClose|DraftLeaveGuard|QuizLeaveGuard)\(/
        );
    });
});
