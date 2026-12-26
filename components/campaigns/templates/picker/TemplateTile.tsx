'use client';

import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';

import { SelectedMark, TileFrame } from './TileFrame';

import { LanguageFlag } from '@/components/common/LanguageFlag';
import { HudButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';
import { nativeLanguageName } from '@/lib/i18n/locale/native-language-names';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { ruleSystemLabelKey } from '@/lib/i18n/scopes/system-scope';
import { cn } from '@/lib/utils';
import type { TemplateTileModel } from '@/lib/utils/campaigns/template-tiles';
import { templateDisplayName } from '@/lib/utils/templates/registry';
import type { TemplateSelection } from '@/types/campaign/campaigns';

interface TemplateTileProps {
    tile: TemplateTileModel;
    actions: {
        onSelect: () => void;
        onLanguage: (selection: TemplateSelection) => void;
    };
}

// Fixed backdrops matching the cover artwork, independent of the theme.
const PLATE = { dark: 'bg-black', light: 'bg-white' } as const;

export function TemplateTile({ tile, actions }: TemplateTileProps) {
    const t = useTranslations('campaigns.templatePicker');

    const tg = useTranslator('gameTerms');

    const uiLocale = useLocale();

    const { card, selected, recommended, cover, languages } = tile;

    const counts = [
        t('counts.races', { count: card.counts.races ?? 0 }),
        t('counts.units', { count: card.counts.units ?? 0 }),
        t('counts.spells', { count: card.counts.spells ?? 0 }),
    ].join(' · ');

    return (
        <TileFrame
            selected={selected}
            artClass={cover && PLATE[cover.plate]}
            art={
                cover && (
                    <Image
                        src={cover.src}
                        alt=""
                        fill
                        sizes="144px"
                        className={cn(
                            cover.fit === 'cover'
                                ? 'object-cover'
                                : 'object-contain p-4',
                            cover.muted && 'opacity-60 grayscale'
                        )}
                    />
                )
            }
        >
            <div className="flex flex-1 flex-col justify-center gap-1.5 p-4">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                        {card.system && (
                            <HudPill tone="npc">
                                {tg(ruleSystemLabelKey(card.system))}
                            </HudPill>
                        )}
                        {recommended && (
                            <HudPill tone="meta">{t('recommended')}</HudPill>
                        )}
                    </div>
                    <div className="relative z-10 flex shrink-0 items-center gap-1">
                        {selected && <SelectedMark />}
                        {languages.length > 1 &&
                            languages.map((lang) => (
                                <HudButton
                                    key={lang.code}
                                    title={nativeLanguageName(lang.code)}
                                    aria-label={nativeLanguageName(lang.code)}
                                    aria-pressed={lang.active}
                                    onClick={() =>
                                        actions.onLanguage(lang.selection)
                                    }
                                    className={cn(
                                        'overflow-hidden rounded-sm border border-hud-edge p-0 pointer-coarse:min-h-0',
                                        lang.active
                                            ? 'ring-2 ring-hud-accent'
                                            : 'opacity-50 hover:opacity-100'
                                    )}
                                >
                                    <span className="block h-5 w-7">
                                        <LanguageFlag code={lang.code} />
                                    </span>
                                </HudButton>
                            ))}
                    </div>
                </div>
                <HudButton
                    aria-pressed={selected}
                    onClick={actions.onSelect}
                    className="text-left after:absolute after:inset-0 after:content-['']"
                >
                    <h3 className="hud-sc text-lg leading-tight text-hud-ink">
                        {templateDisplayName(card, uiLocale)}
                    </h3>
                </HudButton>
                <p className="line-clamp-3 text-xs text-hud-muted">
                    {[card.description, counts].filter(Boolean).join(' — ')}
                </p>
            </div>
        </TileFrame>
    );
}
