'use client';

import { useTranslations } from 'next-intl';

import { AttackRow } from '../combat/AttackRow';
import { CombatRow } from '../combat/CombatRow';
import { ScaleRows } from '../combat/ScaleRows';
import { useProfile } from '../ProfileContext';
import { combatParts } from './combat-parts';

import { EmptyState } from '@/components/common/states';
import { HudSection } from '@/components/hud/form';
import { HudSheetHeading } from '@/components/hud/page';
import { systemUiOf } from '@/components/systems';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { targetsLabel } from '@/lib/utils/characters/sheet/targets';
import { signed } from '@/lib/utils/common/format/format';

export function CombatTab() {
    const { campaignId, sheet } = useProfile();

    const t = useTranslations('characterProfile.combat');

    const tg = useTranslations('gameTerms');

    const tr = useTranslations('rest.badges');

    const { data: rules } = useCampaignRules(campaignId);

    const { def: system, system: ref } = useCampaignSystem(
        campaignId,
        sheet.system
    );

    const Ui = systemUiOf(ref.key, ref.modules);

    const { armor, defense, state } = combatParts(sheet, system, Ui);

    const { rest } = sheet;

    return (
        <>
            {system.attacks && (
                <HudSection
                    panel
                    header={<HudSheetHeading>{t('attacks')}</HudSheetHeading>}
                    className="motion-rise [--i:0]"
                >
                    {sheet.attacks.length === 0 ? (
                        <EmptyState
                            title={t('noAttacks')}
                            className="border-hud-rule py-6 text-hud-muted"
                        />
                    ) : (
                        sheet.attacks.map((a, i) => (
                            <AttackRow key={a.id} attack={a} index={i} />
                        ))
                    )}
                </HudSection>
            )}
            {defense && (
                <HudSection
                    panel
                    header={<HudSheetHeading>{t('defense')}</HudSheetHeading>}
                    className="motion-rise [--i:1]"
                >
                    {armor && (
                        <>
                            <CombatRow
                                label="AC"
                                value={String(armor.total)}
                                lines={armor.lines}
                            />
                            <CombatRow
                                label={tg('stats.initiative')}
                                value={(sheet.initiativeRolled ? signed : String)(
                                    sheet.initiative
                                )}
                            />
                            <CombatRow
                                label={tg('stats.speed')}
                                value={String(sheet.speed)}
                            />
                        </>
                    )}
                    {rules &&
                        Ui.sheet?.combatRows?.map((Extra, i) => (
                            <Extra key={i} sheet={sheet} rules={rules} />
                        ))}
                    {system.attacks && (
                        <CombatRow
                            label={t('targets')}
                            hint={t('targetsHint')}
                            value={targetsLabel(sheet.targets, (count) =>
                                t('targetsRanged', { count })
                            )}
                        />
                    )}
                    {sheet.immunities.length > 0 && (
                        <CombatRow
                            label={t('immunities')}
                            value={sheet.immunities.join(', ')}
                        />
                    )}
                </HudSection>
            )}
            <ScaleRows scales={rules?.scales?.list ?? []} />
            {rest && state && (
                <HudSection
                    panel
                    header={<HudSheetHeading>{t('state')}</HudSheetHeading>}
                    className="motion-rise [--i:2]"
                >
                    {Ui.sheet?.stateRows?.map((Row, i) => (
                        <Row key={i} rest={rest} />
                    ))}
                    {rest.dead && (
                        <CombatRow label={tr('dead')} value={'\u2020'} />
                    )}
                </HudSection>
            )}
        </>
    );
}
