import { CorruptionBlock } from './CorruptionBlock';
import { CorruptionStat } from './CorruptionStat';

import type { StatsTabProps, SystemUi } from '@/components/systems/types';

export const withCorruption = (Base: SystemUi['StatsTab']) =>
    function StatsTabWithCorruption(props: StatsTabProps) {
        return (
            <>
                <Base {...props} />
                {props.section === 'top' && <CorruptionBlock />}
            </>
        );
    };

export const withCorruptionStat = (Base: SystemUi['HeroStats']) =>
    function HeroStatsWithCorruption() {
        return (
            <Base>
                <CorruptionStat />
            </Base>
        );
    };
