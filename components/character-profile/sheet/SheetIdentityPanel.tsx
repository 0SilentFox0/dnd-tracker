'use client';

import { type ReactNode, type Ref, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useIdentityDraft } from '../IdentityDraft';
import { useProfile } from '../ProfileContext';
import { ArcaneRecoveryPanel } from '../rest/ArcaneRecoveryPanel';
import { HitDicePanel } from '../rest/HitDicePanel';
import { RestBadges } from '../rest/RestBadges';
import { PortraitDialog } from './PortraitDialog';
import { SheetBanner } from './SheetBanner';
import { SheetIdentityChips } from './SheetIdentityChips';
import { SheetVitals } from './SheetVitals';

import { systemUiOf } from '@/components/systems';
import { useAlignmentLabel } from '@/lib/hooks/characters';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { useText } from '@/lib/i18n/use-text';
import { roleLabel } from '@/lib/utils/characters/role-label';
import { signed } from '@/lib/utils/common/format';
import { stagger } from '@/lib/utils/common/motion';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';

export function SheetIdentityPanel({
    badge,
    actions,
    body,
    onPortraitChange,
    children,
    ref,
}: {
    badge?: ReactNode;
    actions?: ReactNode;
    body?: ReactNode;
    onPortraitChange?: (value: string) => void;
    children?: ReactNode;
    ref?: Ref<HTMLElement>;
}) {
    const { campaignId, sheet } = useProfile();

    const tc = useTranslations('characterProfile.hero');

    const text = useText();

    const [portraitOpen, setPortraitOpen] = useState(false);

    const alignmentLabel = useAlignmentLabel();

    const draft = useIdentityDraft();

    const id = sheet.identity;

    const shown = {
        name: draft?.name ?? id.name,
        race: draft?.race ?? id.race,
        subrace: draft ? draft.subrace : id.subrace,
        className: draft?.class || id.className,
        subclass: draft ? draft.subclass : id.subclass,
        alignment: draft ? draft.alignment : id.alignment,
        avatar: (draft ? draft.avatar : id.avatar) || null,
        level: draft?.level ?? id.level,
    };

    const { def: system, system: current } = useCampaignSystem(
        campaignId,
        sheet.system
    );

    const Ui = systemUiOf(current.key, current.modules);

    const background = sheet.choices?.background?.name;

    const hasClasses = statColumnsOf(system).has('classes');

    const classLabel = `${shown.className}${shown.subclass ? ` (${shown.subclass})` : ''}`;

    const raceLabel = shown.race
        ? `${shown.race}${shown.subrace ? ` (${shown.subrace})` : ''}`
        : '';

    const archetype =
        sheet.hitDice === null && !Ui.hideProgression ? id.archetype : '';

    const role = id.role && roleLabel(id.role);

    const classChip = role ?? (hasClasses ? classLabel : archetype);

    const who = [
        classChip || null,
        raceLabel || null,
        background,
        system.identity.alignments ? alignmentLabel(shown.alignment) : null,
    ].filter(Boolean);

    return (
        <>
            {actions && (
                <div
                    data-testid="sheet-actions"
                    className="sticky top-[calc(var(--shell-header-h)/var(--sheet-zoom,1))] z-20 flex h-[var(--sheet-actions-h)] items-center justify-end gap-2 border-b border-hud-rule bg-hud-page/[.97] px-4 py-1 backdrop-blur"
                >
                    {actions}
                </div>
            )}
            <div className="motion-rise grid grid-cols-[104px_minmax(0,1fr)] px-4 pt-4 pb-4 max-lg:gap-x-4 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-x-8">
                <SheetBanner
                    fill
                    hero={{
                        name: shown.name,
                        avatar: shown.avatar,
                        raceColor: id.raceColor,
                        raceIcon: id.raceIcon,
                        race: shown.race,
                    }}
                    onPortrait={
                        onPortraitChange
                            ? () => setPortraitOpen(true)
                            : undefined
                    }
                />
                <div className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:justify-between lg:gap-4">
                    <header
                        ref={ref}
                        className="col-start-2 grid min-w-0 content-start gap-3 self-center lg:self-start lg:pt-1"
                        style={stagger(0)}
                    >
                        <div className="grid gap-1.5">
                            <h1 className="hud-title text-2xl leading-none text-balance [overflow-wrap:anywhere] text-hud-ink lg:text-[56px] lg:leading-[.95]">
                                {shown.name}
                            </h1>
                            <p className="hud-title flex flex-wrap text-sm text-hud-muted lg:hidden">
                                {who.map((part, i) => (
                                    <span key={i} className="whitespace-nowrap">
                                        {i > 0 && (
                                            <span
                                                aria-hidden
                                                className="px-1 text-hud-faint-deco"
                                            >
                                                ·
                                            </span>
                                        )}
                                        {i === 0 ? (
                                            <b className="text-hud-accent-fg">
                                                {part}
                                            </b>
                                        ) : (
                                            part
                                        )}
                                    </span>
                                ))}
                            </p>
                        </div>
                        <SheetIdentityChips
                            race={{
                                label: tc('raceLabel'),
                                name: raceLabel,
                                icon: id.raceIcon,
                            }}
                            heroClass={{
                                label:
                                    role && system.identity.role
                                        ? text(system.identity.role)
                                        : tc('classLabel'),
                                name: classChip,
                                icon: id.classIcon ?? null,
                            }}
                            extras={[
                                {
                                    label: tc('backgroundLabel'),
                                    value: background,
                                },
                                {
                                    label: tc('alignmentLabel'),
                                    value: system.identity.alignments
                                        ? alignmentLabel(shown.alignment)
                                        : null,
                                },
                            ]}
                        />
                    </header>
                    <SheetVitals card />
                </div>
                {badge && <div className="col-span-full mt-4">{badge}</div>}
                {children && (
                    <div className="col-span-full mt-5 lg:mt-6">{children}</div>
                )}
                <div
                    className="motion-rise col-span-full flex flex-wrap items-center gap-x-6 text-sm text-hud-muted empty:hidden [&_li]:min-h-0 [&_ul]:mt-0 [&_ul]:flex [&_ul]:flex-wrap [&_ul]:space-y-0 [&_ul]:gap-x-6"
                    style={stagger(1)}
                >
                    {sheet.classTable?.map((line) => (
                        <p key={line} className="py-1.5">
                            {line}
                        </p>
                    ))}
                    {sheet.rest && <RestBadges />}
                    {sheet.rest && system.rest.kinds && <HitDicePanel />}
                    {sheet.rest && system.rest.kinds && <ArcaneRecoveryPanel />}
                </div>
                {body && <div className="col-span-full -mx-4 mt-2">{body}</div>}
            </div>
            {onPortraitChange && (
                <PortraitDialog
                    open={portraitOpen}
                    onOpenChange={setPortraitOpen}
                    value={shown.avatar ?? ''}
                    onChange={onPortraitChange}
                    name={shown.name}
                />
            )}
        </>
    );
}

export function CompactHero() {
    const { campaignId, sheet } = useProfile();

    const t = useTranslations('characterProfile.hero');

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const hideProgression = systemUiOf(
        system.key,
        system.modules
    ).hideProgression;

    const hp = sheet.rest?.hp
        ? t(hideProgression ? 'woundsCurrent' : 'hpCurrent', {
              current: sheet.rest.hp.current,
              max: sheet.rest.hp.max,
          })
        : t(hideProgression ? 'woundsTotal' : 'hpTotal', {
              total: sheet.hp.total,
          });

    return (
        <div className="flex items-center justify-between gap-2 px-4 pt-2 text-xs text-hud-muted">
            <span className="hud-sc truncate text-sm text-hud-ink">
                {sheet.identity.name}
                {!hideProgression && ` · ${sheet.identity.level}`}
            </span>
            <span className="shrink-0 tabular-nums">
                {hp}
                {!hideProgression &&
                    sheet.armorClass &&
                    ` · AC ${sheet.armorClass.total} · ${t('short.toHit')} ${sheet.bestToHit == null ? '—' : signed(sheet.bestToHit)}`}
            </span>
        </div>
    );
}
