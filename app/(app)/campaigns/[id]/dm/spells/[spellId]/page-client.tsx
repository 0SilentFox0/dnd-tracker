'use client';

import { QueryState } from '@/components/common/states';
import { HudPage, HudPanel } from '@/components/hud/page';
import { SpellProfileSection } from '@/components/spells/page/profile/SpellProfileSection';
import { SpellDescription } from '@/components/spells/page/SpellDescription';
import { SpellFlowPanel } from '@/components/spells/page/SpellFlowPanel';
import { SpellKnownBy } from '@/components/spells/page/SpellKnownBy';
import { SpellPageHero } from '@/components/spells/page/SpellPageHero';
// deep import: the barrel would pull card-model and zod into the battle and profile entry chunks
import { useSpellPage } from '@/lib/hooks/spells/useSpellPage';

export function SpellPageClient({
    campaignId,
    spellId,
}: {
    campaignId: string;
    spellId: string;
}) {
    const { query, card, flow, groups, knownBy, hrefs, profile, actions } =
        useSpellPage(campaignId, spellId);

    return (
        <HudPage width="list">
            <QueryState query={query}>
                {(spell) =>
                    card &&
                    flow && (
                        <div className="space-y-4">
                            <SpellPageHero
                                spell={spell}
                                card={card}
                                groups={groups}
                                hrefs={hrefs}
                                actions={actions}
                            >
                                <SpellDescription
                                    description={spell.description ?? ''}
                                    campaignId={campaignId}
                                />
                            </SpellPageHero>
                            <HudPanel className="space-y-6">
                                <SpellProfileSection
                                    campaignId={campaignId}
                                    spellId={spellId}
                                    query={profile}
                                />
                            </HudPanel>
                            <SpellFlowPanel flow={flow} spell={spell} />
                            <SpellKnownBy units={knownBy} unitHref={hrefs.unit} />
                        </div>
                    )
                }
            </QueryState>
        </HudPage>
    );
}
