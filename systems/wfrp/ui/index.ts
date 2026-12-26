import dynamic from 'next/dynamic';

import { ActionResult } from './battle/ActionResult';
import { D100RollBody } from './battle/D100RollBody';
import { D100RollTitle } from './battle/D100RollTitle';
import { UnreadGearNote } from './equipment/UnreadGearNote';
import { HeroStats } from './HeroStats';
import { WFRP_UI_ICONS } from './icons';
import { ResourceFields } from './ResourceFields';
import { RestBadges } from './RestBadges';
import { RollDialogBody } from './RollDialogBody';
import { StatsFields } from './StatsFields';
import { StatsTab } from './StatsTab';
import { SystemConditionsDialog } from './SystemConditionsDialog';
import { UnitStatsFields } from './UnitStatsFields';

import { SlotLoading } from '@/components/common/states/SlotLoading';
import { type SystemBattleUi, type SystemUi } from '@/components/systems/types';
import { WFRP_POOLS } from '@/systems/wfrp/rules/resource-pools';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

const ArtifactStatsEditor = dynamic(
    () =>
        import('./equipment/ArtifactStatsEditor').then((m) => m.ArtifactStatsEditor),
    { loading: () => null }
);

const EquippedSummary = dynamic(
    () =>
        import('./equipment/EquippedArmourSummary').then(
            (m) => m.EquippedArmourSummary
        ),
    { loading: () => null }
);

// rules sections pull zod via the tables schema; the player profile graph must stay zod-free
const EditionSection = dynamic(
    () =>
        import('@/systems/wfrp/ui/rules/EditionSection').then(
            (m) => m.EditionSection
        ),
    { loading: SlotLoading }
);

const TablesSection = dynamic(
    () =>
        import('@/systems/wfrp/ui/rules/TablesSection').then((m) => m.TablesSection),
    { loading: SlotLoading }
);

const ConditionTestPanel = dynamic(
    () =>
        import('./battle/ConditionTestPanel').then((m) => m.ConditionTestPanel),
    { loading: () => null }
);

const FateReactionDialog = dynamic(
    () =>
        import('./battle/FateReactionDialog').then((m) => m.FateReactionDialog),
    { loading: () => null }
);

const FateWaitingNotice = dynamic(
    () =>
        import('./battle/FateWaitingNotice').then((m) => m.FateWaitingNotice),
    { loading: () => null }
);

const MomentumPanel = dynamic(
    () =>
        import('./battle/momentum/MomentumPanel').then((m) => m.MomentumPanel),
    { loading: () => null }
);

const battle: SystemBattleUi = {
    RollBody: D100RollBody,
    RollTitle: D100RollTitle,
    ConditionTestPanel,
    ConditionsDialog: SystemConditionsDialog,
    heroPanels: [MomentumPanel],
    dialogs: [FateReactionDialog],
    notices: [FateWaitingNotice],
};

export const WFRP_UI_ICON_MAP = Object.assign(
    {},
    ...Object.values(WFRP_UI_ICONS)
) as NonNullable<SystemUi['uiIcons']>;

export const WFRP_MODULE_UI: SystemUi = {
    battle,
    uiIcons: WFRP_UI_ICON_MAP,
    rulesSections: {
        tables: TablesSection,
        edition: EditionSection,
    },
    HeroStats,
    StatsTab,
    RollDialogBody,
    StatsFields,
    UnitStatsFields,
    ArtifactStatsEditor,
    ArtifactUnreadGear: UnreadGearNote,
    EquippedSummary,
    RestBadges,
    ResourceFields,
    ActionResult,
    resourcePoolKeys: WFRP_POOLS.map((pool) => pool.key),
    resourceDefaults: (sheet) => {
        const block = SHEET_SLOT.read(sheet.systemSlot);

        return {
            fortune: String(block?.fortune ?? 0),
            fate: String(block?.fateLeft ?? 0),
            sin: String(block?.sin ?? 0),
        };
    },
};
