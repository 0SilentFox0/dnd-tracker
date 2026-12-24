import { CastResultLines } from '@/systems/wfrpmagic/ui/battle/CastResultLines';

import type { ActionResultProps, SystemUi } from '@/components/systems/types';
import { ACTION_SLOT } from '@/systems/wfrp/rules/public';

export const withCastResult = (Base: SystemUi['ActionResult']) =>
    function ActionResultWithCast(props: ActionResultProps) {
        const cast = ACTION_SLOT.read(props.details)?.cast;

        if (cast) return <CastResultLines cast={cast} />;

        return Base ? <Base {...props} /> : null;
    };
