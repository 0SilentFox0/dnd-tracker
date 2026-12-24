import dynamic from 'next/dynamic';

import { CastTestBody } from '../battle/CastTestBody';
import { ChannelLabel } from '../battle/ChannelLabel';
import { MagicTab } from '../MagicTab';
import { withCastResult } from '../spells/withCastResult';
import { withMalignantToggle } from '../spells/withMalignantToggle';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

const ChannelDialog = dynamic(() =>
    import('@/systems/wfrp/ui/battle/ChannelDialog').then(
        (m) => m.ChannelDialog
    )
);

const DispelPanel = dynamic(() =>
    import('@/systems/wfrp/ui/battle/DispelPanel').then((m) => m.DispelPanel)
);

const SustainZonePanel = dynamic(() =>
    import('@/systems/wfrp/ui/battle/SustainZonePanel').then(
        (m) => m.SustainZonePanel
    )
);

const SpellMagicFields = dynamic(() =>
    import('@/systems/wfrp/ui/spells/SpellMagicFields').then(
        (m) => m.SpellMagicFields
    )
);

export const MAGIC_UI: Addon<SystemUi> = {
    id: 'magic',
    claims: ['ActionResult', 'battle.ConditionsDialog'],
    build: (prev) => ({
        battle: {
            CastTest: CastTestBody,
            ChannelDialog,
            ChannelLabel,
            ...(prev.battle.ConditionsDialog && {
                ConditionsDialog: withMalignantToggle(
                    prev.battle.ConditionsDialog
                ),
            }),
            heroPanels: [DispelPanel, SustainZonePanel],
        },
        SpellMagicFields,
        MagicTab,
        ActionResult: withCastResult(prev.ActionResult),
    }),
};
