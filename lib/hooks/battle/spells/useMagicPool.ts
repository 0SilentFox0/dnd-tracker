'use client';

import { useTranslations } from 'next-intl';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { creatureMana } from '@/lib/utils/battle/spell/pay/creature-mana';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { manaLeft } from '@/lib/utils/battle/spell/pay/resource';
import type { BattleParticipant } from '@/types/battle';

/** Props of the reserve bar; null for whoever has none or is not the viewer's to see */
export function useMagicPool(p: BattleParticipant | null | undefined) {
    const { battle, viewer } = useBattleSceneData();

    const tPay = useTranslations('battleWizards.spell.pay');

    const tMagic = useTranslations('battleInterface.magic');

    const mana = battle.rules.magicLayers?.mana;

    if (
        !p ||
        !mana ||
        !(viewer.isDM || p.basicInfo.controlledBy === viewer.userId)
    )
        return null;

    const name = mana.name || tPay('defaultMana');

    const share = creatureMana(p, battle.rules);

    if (share)
        return {
            current: share.percent,
            max: 100,
            name,
            colour: mana.color,
            view: 'bar' as const,
            caption: tMagic('creature', { name, percent: share.percent }),
        };

    const own = layerOf(p)?.pay === 'mana' ? manaLeft(p) : null;

    return own && { ...own, name, colour: mana.color, view: mana.view };
}
