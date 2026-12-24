'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import { ProfileSpellBook } from '../hero/ProfileSpellBook';
import { useProfile } from '../ProfileContext';
import { SlotPips } from './SlotPips';

import { NewPill } from '@/components/common/entity/NewPill';
import { spellLevelMetal } from '@/components/hud';
import { HudSection } from '@/components/hud/form';
import { EmptySpellBook } from '@/components/spells/book/SpellBookPages';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { spellLevelRoman } from '@/lib/constants/spells';
import { useSeenOnOpen } from '@/lib/hooks/notifications';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { translateIssue } from '@/lib/i18n/translate-issue';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format';
import type { CharacterSheet } from '@/types/characters';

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

export function MagicTab() {
    const { sheet, campaignId, characterId } = useProfile();

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const SpellPicksNudge = systemUiOf(system.key, system.modules).hero
        ?.SpellPicksNudge;

    const canEdit =
        !!sheet.rest?.persist && (sheet.viewer.isOwner || sheet.viewer.isDM);

    const t = useTranslations('characterProfile.magic');

    const tr = useTranslator();

    const newSpells = useSeenOnOpen(campaignId, {
        types: ['spell'],
        enabled: sheet.viewer.isOwner && !sheet.viewer.isDM,
    });

    const [open, setOpen] = useState(false);

    const slots = sheet.slots ?? [];

    return (
        <>
            {SpellPicksNudge && <SpellPicksNudge />}
            {newSpells.size > 0 && (
                <NewPill count={newSpells.size} className="mb-2" />
            )}
            {sheet.magic && <CastingStats magic={sheet.magic} />}
            {sheet.pact && (
                <HudSection title={t('pact')}>
                    {canEdit ? (
                        <SlotPips
                            campaignId={campaignId}
                            characterId={characterId}
                            slotKey="pact"
                            level={sheet.pact.level}
                            max={sheet.pact.max}
                            current={sheet.pact.current}
                        />
                    ) : (
                        <span
                            aria-label={t('pactSlots', {
                                current: sheet.pact.current,
                                max: sheet.pact.max,
                                level: spellLevelRoman(sheet.pact.level),
                            })}
                            className={cn(
                                'hud-sc metal-fill inline-block rounded-lg px-3 py-1.5 text-sm',
                                spellLevelMetal(sheet.pact.level)
                            )}
                        >
                            {spellLevelRoman(sheet.pact.level)} ·{' '}
                            {sheet.pact.current}/{sheet.pact.max}
                        </span>
                    )}
                </HudSection>
            )}
            {slots.length > 0 && (
                <HudSection title={t('slots')}>
                    <div className="flex flex-wrap gap-1.5">
                        {slots.map((s) =>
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
                        slots={slots}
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
