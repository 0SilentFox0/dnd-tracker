import { CastResultLines } from '../battle/CastResultLines';

import type { ActionResultProps, SystemUi } from '@/components/systems/types';
import { ACTION_SLOT } from '@/systems/wfrp/rules/slots';

export const withCastResult = (Base: SystemUi['ActionResult']) =>
    function ActionResultWithCast(props: ActionResultProps) {
        const cast = ACTION_SLOT.read(props.details)?.cast;

        if (cast) return <CastResultLines cast={cast} />;

        return Base ? <Base {...props} /> : null;
    };
