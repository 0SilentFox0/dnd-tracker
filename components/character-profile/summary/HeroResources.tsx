'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { ChargesList } from '../rest/ChargesList';
import { SlotPips } from '../tabs/SlotPips';

export function HeroResources() {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.magic');

    const slots = sheet.slots.filter((s) => s.count > 0);

    const hasCharges = !!sheet.rest?.persist && sheet.rest.charges.length > 0;

    if (slots.length === 0 && !sheet.pact && !hasCharges) return null;

    return (
        <section className="flex flex-col gap-3" data-testid="hero-resources">
            {(slots.length > 0 || sheet.pact) && (
                <div>
                    <h3 className="hud-label mb-1">{t('slots')}</h3>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {sheet.pact && (
                            <SlotPips
                                campaignId={campaignId}
                                characterId={characterId}
                                slotKey="pact"
                                level={sheet.pact.level}
                                max={sheet.pact.max}
                                current={sheet.pact.current}
                            />
                        )}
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
            <ChargesList />
        </section>
    );
}
