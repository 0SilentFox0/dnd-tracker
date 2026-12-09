'use client';

import { QueryState } from '@/components/common/states';
import { HudPage } from '@/components/hud/page';
import { SpellDescription } from '@/components/spells/page/SpellDescription';
import { SpellFlowPanel } from '@/components/spells/page/SpellFlowPanel';
import { SpellKnownBy } from '@/components/spells/page/SpellKnownBy';
import { SpellPageHero } from '@/components/spells/page/SpellPageHero';
import { useSpellPage } from '@/lib/hooks/spells';

export function SpellPageClient({
    campaignId,
    spellId,
}: {
    campaignId: string;
    spellId: string;
}) {
    const { query, card, flow, groups, knownBy, hrefs, actions } = useSpellPage(
        campaignId,
        spellId
    );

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
                            />
                            <SpellFlowPanel flow={flow} />
                            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
                                <SpellDescription
                                    description={spell.description ?? ''}
                                    campaignId={campaignId}
                                />
                                <SpellKnownBy
                                    units={knownBy}
                                    unitHref={hrefs.unit}
                                />
                            </div>
                        </div>
                    )
                }
            </QueryState>
        </HudPage>
    );
}
