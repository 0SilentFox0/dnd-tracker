'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

import { SpellArena } from './SpellArena';
import { SpellCard } from './SpellCard';
import { SpellLegend } from './SpellLegend';
import type { SpellArenaHandle, SpellCardData } from './types';

import '@/components/battle/hud/battle-hud.css';
import '@/components/hud/tool/hud-tool.css';
import '@/components/fx/fx.css';
import '@/components/battle/dev/fx-lab.css';
import { HudChipTabs, HudPage, HudPageHeader } from '@/components/hud/page';
import { SpellBattlePreview } from '@/components/spells/preview/SpellBattlePreview';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { byName } from '@/lib/utils/common/format/text';

const ALL = 'all';

const bySchool = (spells: SpellCardData[]) => {
    const groups = new Map<string, SpellCardData[]>();

    for (const s of spells)
        groups.set(s.school, [...(groups.get(s.school) ?? []), s]);

    return [...groups].map(([school, list]) => ({
        school,
        spells: [...list].sort((a, b) => a.level - b.level || byName(a, b)),
    }));
};

export function FxSpells({ spells }: { spells: SpellCardData[] }) {
    const arena = useRef<SpellArenaHandle>(null);

    const [school, setSchool] = useState(ALL);

    const groups = bySchool(spells);

    const tabs = [
        { key: ALL, label: 'All' },
        ...groups.map((g) => ({ key: g.school, label: g.school })),
    ];

    const [picked, setPicked] = useState<SpellCardData | null>(null);

    const [bookLook, setBookLook] = useState(true);

    const play = (spell: SpellCardData) => {
        setPicked(spell);
        arena.current?.play(spell);
    };

    return (
        <div className="battle-hud min-h-dvh">
            <HudPage className="max-w-screen-xl">
                <HudPageHeader
                    title="Spells and effects"
                    subtitle={`All ${spells.length} library spells: what they do and which animation, frame and auras the battle shows.`}
                    actions={
                        <Link
                            href="/dev/fx-lab"
                            className="flex h-9 items-center rounded-full px-4 text-sm text-hud-bone"
                        >
                            Animation lab
                        </Link>
                    }
                >
                    <HudChipTabs
                        ariaLabel="School"
                        items={tabs.map((t) => ({
                            ...t,
                            active: t.key === school,
                            onSelect: () => setSchool(t.key),
                        }))}
                    />
                </HudPageHeader>
                <SpellLegend />
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
                    <div className="lg:sticky lg:top-[calc(var(--app-header-h)+1rem)] lg:order-2">
                        <SpellArena ref={arena} />
                        {picked && (
                            <div
                                data-testid="fx-spells-book"
                                className="hud-book mt-3 rounded-xl bg-[#e9dec5] p-4 text-[#2a2018]"
                            >
                                <p className="text-sm text-[#7a6650] italic">
                                    This is how the spell looks in the spellbook
                                    and the reference
                                </p>
                                <p className="hud-sc text-lg font-bold">
                                    {picked.name}
                                </p>
                                <Label
                                    variant="plain"
                                    className="mt-1 flex items-center gap-2 text-sm"
                                >
                                    <Checkbox
                                        checked={bookLook}
                                        onCheckedChange={(v) =>
                                            setBookLook(v === true)
                                        }
                                    />
                                    Spellbook look
                                </Label>
                                <SpellBattlePreview
                                    key={`${picked.key}-${bookLook}`}
                                    spell={picked.previewSpell}
                                    variant={bookLook ? 'book' : 'hud'}
                                    className="mt-3"
                                />
                            </div>
                        )}
                    </div>
                    <div className="space-y-6 lg:order-1">
                        {groups
                            .filter(
                                (g) => school === ALL || g.school === school
                            )
                            .map((g) => (
                                <section key={g.school} aria-label={g.school}>
                                    <h2 className="hud-sc mb-2 text-lg font-bold text-[var(--ink)]">
                                        {g.school}{' '}
                                        <span className="text-sm font-normal text-hud-muted">
                                            · {g.spells.length}
                                        </span>
                                    </h2>
                                    <div className="space-y-2">
                                        {g.spells.map((s) => (
                                            <SpellCard
                                                key={s.key}
                                                spell={s}
                                                onPlay={play}
                                            />
                                        ))}
                                    </div>
                                </section>
                            ))}
                    </div>
                </div>
            </HudPage>
        </div>
    );
}
