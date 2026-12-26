import type { ComponentType, ReactNode } from 'react';

import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import type {
    DmParticipantActions,
    TurnGateControls,
    useAttackWizard,
    useSpellBook,
} from '@/lib/hooks/battle';
import type { SystemConditionBody } from '@/lib/hooks/battles';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';
import type { TurnGateOutcome } from '@/lib/utils/battle/flows';
import type { SlotView } from '@/lib/utils/battle/view/dock/slots';
import type { BattleKnowledge } from '@/lib/utils/battle/view/redaction/knowledge';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

export interface SystemConditionsDialogProps {
    participant: BattleParticipant | null;
    onClose: () => void;
    onSubmit: (body: SystemConditionBody) => void;
    isPending: boolean;
    /** What a module adds under the current conditions */
    children?: ReactNode;
}

export interface RollBodyProps {
    wizard: ReturnType<typeof useAttackWizard>;
}

export interface CastTestProps {
    book: ReturnType<typeof useSpellBook>;
}

export interface ChannelDialogProps {
    hero: BattleParticipant;
    open: boolean;
    onClose(): void;
    onDone?(): void;
}

export interface ConditionTestPanelProps {
    hero: BattleParticipant;
}

export interface DefenseCtx {
    order: BattleParticipant[];
    log: BattleAction[];
    knowledge?: BattleKnowledge;
    exact: boolean;
}

export interface HeroStatsProps {
    hero: BattleParticipant;
    compact: boolean;
}

export interface ParticipantStatsProps {
    participant: BattleParticipant;
    exact: boolean;
}

export interface HeroPanelProps {
    hero: BattleParticipant;
}

export interface BattleBadgeProps {
    participant: BattleParticipant;
    place: 'hero' | 'row';
}

export interface TurnStartPanelProps {
    hero: BattleParticipant;
    gate: TurnGateControls;
}

export interface ParticipantToolDialogProps {
    participant: BattleParticipant;
    onClose: () => void;
}

/** A tile a module adds to the DM tools of a participant in an active battle; name and hint come from `battleDm.tools.<id>` */
export type ParticipantTool = {
    id: DmToolId;
    icon: PaletteIcon;
    /** A visible tool counts as in use, so the simple mode shows it too */
    visible(p: BattleParticipant): boolean;
    active?(p: BattleParticipant): boolean;
    /** The tile of another module that is shown along with this one */
    needs?: DmToolId;
} & (
    | {
          onClick(p: BattleParticipant, handlers: DmParticipantActions): void;
          Dialog?: undefined;
      }
    /** The tile opens this window; it stays bound to the participant while the battle changes */
    | {
          Dialog: ComponentType<ParticipantToolDialogProps>;
          onClick?: undefined;
      }
);

/** Every slot is optional: a missing slot is a missing mechanic */
export interface SystemBattleUi {
    HeroStats?: ComponentType<HeroStatsProps>;
    defense?(participant: BattleParticipant, ctx: DefenseCtx): string | null;
    ParticipantStats?: ComponentType<ParticipantStatsProps>;
    /** Names a named slot pool for screen readers; without it the pool reads as a numbered one */
    useOwnSlotLabel?(): (slot: SlotView) => string;
    ConditionsDialog?: ComponentType<SystemConditionsDialogProps>;
    /** Lists concatenate across modules in composition order */
    heroPanels?: readonly ComponentType<HeroPanelProps>[];
    badges?: readonly ComponentType<BattleBadgeProps>[];
    participantTools?: readonly ParticipantTool[];
    dialogs?: readonly ComponentType[];
    notices?: readonly ComponentType[];
    /** One module claims it: the check a participant resolves before the first action */
    turnStart?: {
        Panel: ComponentType<TurnStartPanelProps>;
        Label: ComponentType<{ outcome?: TurnGateOutcome }>;
    };
    RollBody?: ComponentType<RollBodyProps>;
    RollTitle?: ComponentType;
    CastTest?: ComponentType<CastTestProps>;
    /** What the caster declares before the test to widen the aim; shown on the page of the spell too */
    CastExtension?: ComponentType<CastTestProps>;
    ChannelDialog?: ComponentType<ChannelDialogProps>;
    ChannelLabel?: ComponentType;
    ConditionTestPanel?: ComponentType<ConditionTestPanelProps>;
}
