'use client';

import { useTranslations } from 'next-intl';

import { AdvanceLedger } from './advancement/AdvanceLedger';
import {
    AdvanceCharacteristics,
    AdvanceSkills,
} from './advancement/AdvanceSections';
import { CareerPanel } from './advancement/CareerPanel';
import { TalentRows } from './advancement/TalentRows';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { LoadingState } from '@/components/common/states';
import { HudSection } from '@/components/hud/form';
import { useAdvance, useAdvancePricing } from '@/systems/wfrp/hooks';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

export function AdvancementTab() {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('wfrpAdvancement.ui');

    const advance = useAdvance(campaignId, characterId);

    const pricing = useAdvancePricing(campaignId, characterId);

    if (!pricing) return <LoadingState />;

    const { c, feats, featsById, edition, advancement, price, available } =
        pricing;

    const sections = {
        c,
        price,
        available,
        pending: advance.isPending,
        buy: advance.buy,
        advancement,
        step: edition.advanceStep,
    };

    const skillRows = SHEET_SLOT.read(sheet.systemSlot)?.skills ?? [];

    return (
        <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2 text-sm text-hud-muted">
                <span>{t('balance')}</span>
                <b className="text-lg text-hud-ink tabular-nums">{available}</b>
            </div>
            <CareerPanel
                campaignId={campaignId}
                characterId={characterId}
                state={c.career}
                isDM={sheet.viewer.isDM}
            />
            {advance.error && (
                <p role="alert" className="text-sm text-destructive">
                    {advance.error}
                </p>
            )}
            <AdvanceCharacteristics ctx={sections} />
            <AdvanceSkills ctx={sections} skillRows={skillRows} />
            <HudSection title={t('talents')}>
                <TalentRows
                    feats={feats}
                    talents={c.talents}
                    pricing={{
                        rules: advancement,
                        flat: edition.xpTables === 'canon5e',
                    }}
                    price={(feat, base) =>
                        price('talent', feat.id, base, feat.abilities)
                    }
                    available={available}
                    pending={advance.isPending}
                    onBuy={(key) => void advance.buy({ kind: 'talent', key })}
                />
            </HudSection>
            <HudSection title={t('ledger')}>
                <AdvanceLedger
                    ledger={c.ledger}
                    featsById={featsById}
                    spellNames={
                        new Map(sheet.spells.map((s) => [s.id, s.name]))
                    }
                    isDM={sheet.viewer.isDM}
                    pending={advance.isPending}
                    onUndo={() => void advance.undo()}
                />
            </HudSection>
        </div>
    );
}
