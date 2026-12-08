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
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useCharacter } from '@/lib/hooks/characters';
import { useFeats } from '@/lib/hooks/feats';
import { useAdvance } from '@/systems/wfrp/hooks';
import { useCareers } from '@/systems/wfrp/hooks/careers';
import {
    advancementFor,
    availableXp,
    careerPrice,
    purchaseModsOf,
} from '@/systems/wfrp/rules/advancement';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

export function AdvancementTab() {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('wfrpAdvancement.ui');

    const character = useCharacter(campaignId, characterId);

    const rules = useCampaignRules(campaignId);

    const feats = useFeats(campaignId);

    const advance = useAdvance(campaignId, characterId);

    const careers = useCareers(campaignId);

    if (!character.data || !rules.data || !feats.data || !careers.data)
        return <LoadingState />;

    const edition = editionOf(rules.data);

    const advancement = advancementFor(rules.data.advancement, edition);

    const step = edition.advanceStep;

    const c = readCharacteristics(character.data);

    const available = availableXp(character.data.experience ?? 0, c);

    const career = c.career;

    const tiers = career
        ? careers.data.find((row) => row.id === career.careerId)?.tiers
        : undefined;

    const ctx = career && tiers ? { state: career, tiers } : undefined;

    const mods = purchaseModsOf(
        c.talents,
        new Map(feats.data.map((f) => [f.id, f]))
    );

    const price = (
        kind: 'characteristic' | 'skill' | 'talent',
        key: string,
        base: number | null
    ) =>
        base === null
            ? { cost: null, outOfCareer: null }
            : careerPrice(ctx, advancement, kind, key, base, mods);

    const sections = {
        c,
        price,
        available,
        pending: advance.isPending,
        buy: advance.buy,
        advancement,
        step,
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
                state={career}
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
                    feats={feats.data}
                    talents={c.talents}
                    pricing={{
                        rules: advancement,
                        flat: edition.xpTables === 'canon5e',
                    }}
                    price={(id, base) =>
                        careerPrice(ctx, advancement, 'talent', id, base, mods)
                    }
                    available={available}
                    pending={advance.isPending}
                    onBuy={(key) => void advance.buy({ kind: 'talent', key })}
                />
            </HudSection>
            <HudSection title={t('ledger')}>
                <AdvanceLedger
                    ledger={c.ledger}
                    featsById={new Map(feats.data.map((f) => [f.id, f]))}
                    isDM={sheet.viewer.isDM}
                    pending={advance.isPending}
                    onUndo={() => void advance.undo()}
                />
            </HudSection>
        </div>
    );
}
