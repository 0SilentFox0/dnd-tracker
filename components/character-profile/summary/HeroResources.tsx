'use client';

import { useTranslations } from 'next-intl';

import { MagicPool } from '../magic/MagicPool';
import { useProfile } from '../ProfileContext';
import { ChargesList, sheetCharges } from '../rest/ChargesList';
import { SlotPips } from '../tabs/SlotPips';

import { systemUiOf } from '@/components/systems';
import { useNoOwnPools } from '@/components/systems/compose';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export function HeroResources({ system }: { system?: SystemSelection }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.magic');

    const slots = (sheet.slots ?? []).filter((s) => s.count > 0);

    const hasCharges = sheetCharges(sheet).length > 0;

    const useOwnPools =
        systemUiOf(system?.key ?? sheet.system, system?.modules).sheet?.useOwnPools ??
        useNoOwnPools;

    const ownPools = useOwnPools(sheet);

    const hasSlots = slots.length > 0 || ownPools.length > 0;

    const { pool, uses, copies } = sheet.magicLayer ?? {};

    const hasReserve = !!(pool || uses?.length || copies?.length);

    if (!hasSlots && !hasCharges && !hasReserve) return null;

    return (
        <section className="flex flex-col gap-3" data-testid="hero-resources">
            {hasSlots && (
                <div>
                    <h3 className="hud-label mb-1">{t('slots')}</h3>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {ownPools.map((pool) => (
                            <SlotPips
                                key={pool.key}
                                campaignId={campaignId}
                                characterId={characterId}
                                slotKey={pool.key}
                                level={pool.level}
                                max={pool.max}
                                current={pool.current}
                            />
                        ))}
                        {slots.map((s) => (
                            <SlotPips
                                key={s.level}
                                campaignId={campaignId}
                                characterId={characterId}
                                slotKey={String(s.level)}
                                level={s.level}
                                max={s.count}
                                current={s.current}
                            />
                        ))}
                    </div>
                </div>
            )}
            <MagicPool />
            <ChargesList />
        </section>
    );
}
