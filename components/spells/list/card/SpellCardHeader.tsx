'use client';

import { useTranslations } from 'next-intl';

import { HexBadge } from '@/components/common/badges';
import { ZoomableEntityIcon } from '@/components/common/entity/ZoomableEntityIcon';
import { HudPill } from '@/components/hud/page';
import { SpellIcon } from '@/components/spells/SpellIcon';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';
import type { Spell } from '@/types/spells';

export function SpellCardHeader({
    spell,
    model,
}: {
    spell: Spell;
    model: SpellCardModel;
}) {
    const t = useTranslations('spells.card');

    return (
        <div className="flex items-start gap-3">
            <ZoomableEntityIcon
                src={model.icon}
                name={model.name}
                size={128}
                className="size-28 rounded-lg bg-transparent"
                fallback={<SpellIcon spell={spell} size={112} iconClassName="size-10" />}
            />
            <div className="min-w-0 flex-1 pt-1">
                {model.school && (
                    <p className="truncate text-xs text-hud-accent-fg">{model.school}</p>
                )}
                <h3 className="hud-sc line-clamp-2 text-lg break-words text-hud-ink">
                    {model.name}
                </h3>
                {model.lead && (
                    <p className="mt-1 line-clamp-3 text-sm text-hud-muted">
                        {model.lead}
                    </p>
                )}
                {(model.concentration || model.ritual) && (
                    <div className="mt-2 flex flex-wrap gap-1">
                        {model.concentration && <HudPill>{t('concentration')}</HudPill>}
                        {model.ritual && <HudPill>{t('ritual')}</HudPill>}
                    </div>
                )}
            </div>
            <HexBadge
                value={model.level}
                label={t('level')}
                tone={model.level === 0 ? 'neutral' : 'accent'}
            />
        </div>
    );
}
