'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import { ProfileSpellBook } from '../hero/ProfileSpellBook';
import { MagicPool } from '../magic/MagicPool';
import { useProfile } from '../ProfileContext';
import { SlotPips } from './SlotPips';

import { NewPill } from '@/components/common/entity/NewPill';
import { spellLevelMetal } from '@/components/hud';
import { HudSection } from '@/components/hud/form';
import { EmptySpellBook } from '@/components/spells/book/SpellBookPages';
import { systemUiOf } from '@/components/systems';
import { useNoOwnPools } from '@/components/systems/compose';
import type { OwnSlotPool } from '@/components/systems/types';
import { Button } from '@/components/ui/button';
import { spellLevelRoman } from '@/lib/constants/spells/spells';
import { useSeenOnOpen } from '@/lib/hooks/notifications';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format/format';
import type { CharacterSheet } from '@/types/characters/sheet';

function CastingStats({
    magic,
}: {
    magic: NonNullable<CharacterSheet['magic']>;
}) {
    const t = useTranslations('characterProfile.magic');

    const tr = useTranslator();

    return (
        <div className="mb-4 flex flex-wrap justify-between gap-2 text-sm text-hud-muted">
            <span>
                {t('saveDC')}{' '}
                <b className="text-lg text-hud-ink">{magic.saveDC}</b>
            </span>
            <span>
                {t('attack')}{' '}
                <b className="text-lg text-hud-ink">
                    {signed(magic.attackBonus)}
                </b>
            </span>
            <span>{tr(`gameTerms.abilities.${magic.ability}.label`)}</span>
        </div>
    );
}

function OwnPoolSection({
    pool,
    canEdit,
}: {
    pool: OwnSlotPool;
    canEdit: boolean;
}) {
    const { campaignId, characterId } = useProfile();

    return (
        <HudSection title={pool.title}>
            {canEdit ? (
                <SlotPips
                    campaignId={campaignId}
                    characterId={characterId}
                    slotKey={pool.key}
                    level={pool.level}
                    max={pool.max}
                    current={pool.current}
                />
            ) : (
                <span
                    aria-label={pool.left}
                    className={cn(
                        'hud-sc metal-fill inline-block rounded-lg px-3 py-1.5 text-sm',
                        spellLevelMetal(pool.level)
                    )}
                >
                    {spellLevelRoman(pool.level)} · {pool.current}/{pool.max}
                </span>
            )}
        </HudSection>
    );
}

export function MagicTab() {
    const { sheet, campaignId, characterId } = useProfile();

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const Ui = systemUiOf(system.key, system.modules);

    const SpellPicksNudge = Ui.hero?.SpellPicksNudge;

    const useOwnPools = Ui.sheet?.useOwnPools ?? useNoOwnPools;

    const ownPools = useOwnPools(sheet);

    const canEdit =
        !!sheet.rest?.persist && (sheet.viewer.isOwner || sheet.viewer.isDM);

    const t = useTranslations('characterProfile.magic');

    const tr = useTranslator();

    const newSpells = useSeenOnOpen(campaignId, {
        types: ['spell'],
        enabled: sheet.viewer.isOwner && !sheet.viewer.isDM,
    });

    const [open, setOpen] = useState(false);

    return (
        <>
            {SpellPicksNudge && <SpellPicksNudge />}
            {newSpells.size > 0 && (
                <NewPill count={newSpells.size} className="mb-2" />
            )}
            {sheet.magic && <CastingStats magic={sheet.magic} />}
            <MagicPool prepare />
            {ownPools.map((pool) => (
                <OwnPoolSection key={pool.key} pool={pool} canEdit={canEdit} />
            ))}
            {!!sheet.slots?.length && (
                <HudSection title={t('slots')}>
                    <div className="flex flex-wrap gap-1.5">
                        {sheet.slots.map((s) =>
                            canEdit ? (
                                s.count > 0 && (
                                    <SlotPips
                                        key={s.level}
                                        campaignId={campaignId}
                                        characterId={characterId}
                                        slotKey={String(s.level)}
                                        level={s.level}
                                        max={s.count}
                                        current={s.current}
                                    />
                                )
                            ) : (
                                <span
                                    key={s.level}
                                    aria-label={
                                        sheet.rest?.persist
                                            ? t('slotsLeft', {
                                                  level: spellLevelRoman(
                                                      s.level
                                                  ),
                                                  current: s.current,
                                                  count: s.count,
                                              })
                                            : t('slotsTotal', {
                                                  level: spellLevelRoman(
                                                      s.level
                                                  ),
                                                  count: s.count,
                                              })
                                    }
                                    className={cn(
                                        'hud-sc metal-fill rounded-lg px-3 py-1.5 text-sm',
                                        spellLevelMetal(s.level)
                                    )}
                                >
                                    {spellLevelRoman(s.level)} ·{' '}
                                    {sheet.rest?.persist
                                        ? `${s.current}/${s.count}`
                                        : s.count}
                                </span>
                            )
                        )}
                    </div>
                </HudSection>
            )}
            {sheet.choices &&
                sheet.spells.some((s) => sheet.choices?.spellSources[s.id]) && (
                    <HudSection title={t('fromChoices')}>
                        <ul className="space-y-1 text-sm">
                            {sheet.spells
                                .filter(
                                    (s) => sheet.choices?.spellSources[s.id]
                                )
                                .map((s) => (
                                    <li
                                        key={s.id}
                                        className="flex justify-between gap-2"
                                    >
                                        <span>{s.name}</span>
                                        <span className="text-xs text-hud-muted">
                                            {translateIssue(
                                                tr,
                                                sheet.choices?.spellSources[
                                                    s.id
                                                ] ?? { message: '' }
                                            )}
                                        </span>
                                    </li>
                                ))}
                        </ul>
                    </HudSection>
                )}
            {sheet.spells.length > 0 ? (
                <>
                    <Button
                        size="lg"
                        type="button"
                        className="mt-4 w-full gap-2"
                        onClick={() => setOpen(true)}
                    >
                        <BookOpen className="size-5" />
                        {t('book')}
                    </Button>
                    <ProfileSpellBook
                        spells={sheet.spells}
                        slots={sheet.slots ?? []}
                        open={open}
                        onOpenChange={setOpen}
                    />
                </>
            ) : (
                <div className="mt-4 first:mt-0">
                    <EmptySpellBook text={t('emptyBook')} />
                </div>
            )}
        </>
    );
}
