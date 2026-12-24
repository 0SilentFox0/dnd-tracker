import { CorruptionBlock } from './CorruptionBlock';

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
