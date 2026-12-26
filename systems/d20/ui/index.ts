import dynamic from 'next/dynamic';
import { Crown } from 'lucide-react';

import { CritChoiceDialog } from './battle/crit-choice/CritChoiceDialog';
import { CritChoiceWaitingBanner } from './battle/crit-choice/CritChoiceWaitingBanner';
import { d20Defense } from './battle/defense';
import { HeroStats as BattleHeroStats } from './battle/HeroStats';
import { InitiativeSwapPanel } from './battle/InitiativeSwapPanel';
import { InitiativeSwapPrompt } from './battle/InitiativeSwapPrompt';
import { ParticipantStats } from './battle/ParticipantStats';
import { RiderChoiceDialog } from './battle/rider-choice/RiderChoiceDialog';
import { SpellSlotsPanel } from './battle/SpellSlotsPanel';
import { BackgroundsPage } from './content/BackgroundsPage';
import { ClassesPage } from './content/ClassesPage';
import { PendingChoicesBadge } from './hero/level-up/PendingChoicesBadge';
import { SpellPicksNudge } from './hero/path/SpellPicksNudge';
import { ArcaneRecoveryPanel } from './rest/ArcaneRecoveryPanel';
import { ExhaustionRow } from './rest/ExhaustionRow';
import { HitDicePanel } from './rest/HitDicePanel';
import { ResourceFields } from './rest/ResourceFields';
import { RestBadges } from './rest/RestBadges';
import { RestDialogNote } from './rest/RestDialogNote';
import { ActionsSection } from './rules/ActionsSection';
import { ClassesSection } from './rules/ClassesSection';
import { ConcentrationSection } from './rules/ConcentrationSection';
import { ConditionsSection } from './rules/ConditionsSection';
import { CriticalsSection } from './rules/CriticalsSection';
import { FormulasSection } from './rules/FormulasSection';
import { InitiativeSection } from './rules/InitiativeSection';
import { LongRestHitDice } from './rules/LongRestHitDice';
import { SavesSection } from './rules/SavesSection';
import { HeroStats } from './HeroStats';
import { QuickChecks } from './QuickChecks';
import { RollDialogBody } from './RollDialogBody';
import { StatsFields } from './StatsFields';
import { StatsTab } from './StatsTab';
import { UnitStatsFields } from './UnitStatsFields';

import { SlotLoading } from '@/components/common/states/SlotLoading';
import type { SystemUi } from '@/components/systems/types';
import { useOwnSlotLabel } from '@/systems/d20/hooks/battle/useOwnSlotLabel';
import { useClassMode } from '@/systems/d20/hooks/classes';
import { usePactPools } from '@/systems/d20/hooks/sheet/usePactPools';
import { useChallengeFact } from '@/systems/d20/hooks/units/useChallengeFact';
import { hasLegendaryActions } from '@/systems/d20/rules/legendary/options';

// this chunk also loads in battle: the hero editors, the unit page and the DM windows come on demand
const PathTab = dynamic(
    () =>
        import('./hero/path/PathTab').then((m) => m.PathTab),
    { loading: SlotLoading }
);

const LevelUpAction = dynamic(
    () =>
        import('./hero/level-up/LevelUpAction').then((m) => m.LevelUpAction),
    { loading: () => null }
);

const ChoicesSection = dynamic(
    () =>
        import('./hero/choices/ChoicesSection').then((m) => m.ChoicesSection),
    { loading: SlotLoading }
);

const HeroClassField = dynamic(
    () =>
        import('./hero/class-field/HeroClassField').then((m) => m.HeroClassField),
    { loading: () => null }
);

const SubclassField = dynamic(
    () =>
        import('./hero/SubclassField').then((m) => m.SubclassField),
    { loading: () => null }
);

const SubraceField = dynamic(
    () =>
        import('./hero/lineage/SubraceField').then((m) => m.SubraceField),
    { loading: () => null }
);

const HeroDraftForm = dynamic(
    () =>
        import('./hero/quiz/HeroDraftForm').then((m) => m.HeroDraftForm),
    { loading: SlotLoading }
);

const HeroSkillsSection = dynamic(
    () =>
        import('./hero/HeroSkillsSection').then((m) => m.HeroSkillsSection),
    { loading: () => null }
);

const RaceSpellSlots = dynamic(
    () =>
        import('./hero/race/RaceSpellSlots').then((m) => m.RaceSpellSlots),
    { loading: () => null }
);

const RaceChoices = dynamic(
    () =>
        import('./hero/race/RaceChoices').then((m) => m.RaceChoices),
    { loading: () => null }
);

const FeatChoices = dynamic(
    () =>
        import('./hero/feat/FeatChoices').then((m) => m.FeatChoices),
    { loading: () => null }
);

const FeatPrerequisiteFields = dynamic(
    () =>
        import('./hero/feat/FeatPrerequisiteFields').then((m) => m.FeatPrerequisiteFields),
    { loading: () => null }
);

const LegendaryActionDialog = dynamic(
    () =>
        import('./battle/legendary/LegendaryActionDialog').then(
            (m) => m.LegendaryActionDialog
        ),
    { loading: () => null }
);

const LegendaryPanel = dynamic(
    () =>
        import('./units/LegendaryPanel').then((m) => m.LegendaryPanel),
    { loading: () => null }
);

export const D20_MODULE_UI: SystemUi = {
    formParts: {
        artifactWeapon: true,
        artifactArmor: true,
        artifactProperty: true,
        unitAttackModifiers: true,
        raceAbilityModifiers: true,
    },
    battle: {
        HeroStats: BattleHeroStats,
        defense: d20Defense,
        ParticipantStats,
        useOwnSlotLabel,
        heroPanels: [SpellSlotsPanel, InitiativeSwapPanel],
        participantTools: [
            {
                id: 'pLegendary',
                icon: Crown,
                visible: hasLegendaryActions,
                // the scene actions of a module (a lair) are used from the same window
                Dialog: LegendaryActionDialog,
            },
        ],
        dialogs: [CritChoiceDialog, RiderChoiceDialog, InitiativeSwapPrompt],
        notices: [CritChoiceWaitingBanner],
    },
    rulesSections: {
        criticals: CriticalsSection,
        formulas: FormulasSection,
        initiative: InitiativeSection,
        saves: SavesSection,
        concentration: ConcentrationSection,
        conditions: ConditionsSection,
        actions: ActionsSection,
        classes: ClassesSection,
    },
    rulesTails: { outOfCombat: LongRestHitDice },
    dmPages: { classes: ClassesPage, backgrounds: BackgroundsPage },
    hero: {
        PathTab,
        LevelUp: LevelUpAction,
        ChoicesSection,
        PendingPicks: PendingChoicesBadge,
        SpellPicksNudge,
        useClassMode,
        ClassField: HeroClassField,
        LineageVariantField: SubraceField,
        ClassPathField: SubclassField,
        SkillsSection: HeroSkillsSection,
        RaceFormTabs: { Stats: RaceSpellSlots, Choices: RaceChoices },
        FeatFormTabs: {
            Choices: FeatChoices,
            Prerequisite: FeatPrerequisiteFields,
        },
    },
    DraftForm: HeroDraftForm,
    HeroStats,
    StatsTab,
    QuickChecks,
    RollDialogBody,
    StatsFields,
    UnitStatsFields,
    sheet: { useOwnPools: usePactPools, stateRows: [ExhaustionRow] },
    unitPanels: [LegendaryPanel],
    useUnitFacts: useChallengeFact,
    RestBadges,
    ResourceFields,
    rest: {
        panels: [HitDicePanel, ArcaneRecoveryPanel],
        DialogNote: RestDialogNote,
    },
    resourceDefaults: (sheet) => ({
        tempHp: String(sheet.rest?.hp?.temp ?? 0),
        exhaustion: String(sheet.rest?.exhaustion ?? 0),
    }),
};
