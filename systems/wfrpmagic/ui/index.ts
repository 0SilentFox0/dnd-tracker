import dynamic from 'next/dynamic';

import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { CastExtensionPicker } from '@/systems/wfrpmagic/ui/battle/CastExtensionPicker';
import { CastTestBody } from '@/systems/wfrpmagic/ui/battle/CastTestBody';
import { ChannelLabel } from '@/systems/wfrpmagic/ui/battle/ChannelLabel';
import { MagicTab } from '@/systems/wfrpmagic/ui/MagicTab';
import { withCastResult } from '@/systems/wfrpmagic/ui/spells/withCastResult';
import { withMalignantToggle } from '@/systems/wfrpmagic/ui/spells/withMalignantToggle';

const ChannelDialog = dynamic(
    () =>
        import('@/systems/wfrpmagic/ui/battle/ChannelDialog').then(
            (m) => m.ChannelDialog
        ),
    { loading: () => null }
);

const DispelPanel = dynamic(
    () =>
        import('@/systems/wfrpmagic/ui/battle/DispelPanel').then(
            (m) => m.DispelPanel
        ),
    { loading: () => null }
);

const SustainZonePanel = dynamic(
    () =>
        import('@/systems/wfrpmagic/ui/battle/SustainZonePanel').then(
            (m) => m.SustainZonePanel
        ),
    { loading: () => null }
);

const SpellMagicFields = dynamic(
    () =>
        import('@/systems/wfrpmagic/ui/spells/SpellMagicFields').then(
            (m) => m.SpellMagicFields
        ),
    { loading: () => null }
);

export const WFRPMAGIC_MODULE_UI = defineAddon<SystemUi>((prev) => ({
    battle: {
        CastTest: CastTestBody,
        CastExtension: CastExtensionPicker,
        ChannelDialog,
        ChannelLabel,
        ...(prev.battle.ConditionsDialog && {
            ConditionsDialog: withMalignantToggle(prev.battle.ConditionsDialog),
        }),
        heroPanels: [DispelPanel, SustainZonePanel],
    },
    SpellMagicFields,
    MagicTab,
    ActionResult: withCastResult(prev.ActionResult),
}));
