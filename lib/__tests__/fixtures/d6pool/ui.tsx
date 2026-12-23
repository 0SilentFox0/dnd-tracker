import { D6POOL_SLOT } from './definition';

import { useProfile } from '@/components/character-profile/ProfileContext';
import type {
    ParticipantStatsProps,
    StatsTabProps,
    SystemUi,
} from '@/components/systems/types';

const Empty = () => null;

function SheetPool() {
    const { sheet } = useProfile();

    return (
        <p data-testid="d6pool-sheet">
            {D6POOL_SLOT.read(sheet.systemSlot)?.pool}
        </p>
    );
}

function PoolTest({ section, onRoll, canRoll }: StatsTabProps) {
    if (section !== 'top' || !canRoll) return null;

    return (
        <button
            type="button"
            onClick={() =>
                onRoll({
                    label: 'pool',
                    subject: { kind: 'test', characteristic: 'pool' },
                })
            }
        >
            d6pool-roll
        </button>
    );
}

const BattlePool = ({ participant }: ParticipantStatsProps) => (
    <p data-testid="d6pool-battle">
        {D6POOL_SLOT.read(participant.abilities.system)?.pool}
    </p>
);

export const D6POOL_UI: SystemUi = {
    battle: { ParticipantStats: BattlePool },
    HeroStats: SheetPool,
    StatsTab: PoolTest,
    RollDialogBody: Empty,
    StatsFields: Empty,
    UnitStatsFields: Empty,
    hideProgression: true,
};
