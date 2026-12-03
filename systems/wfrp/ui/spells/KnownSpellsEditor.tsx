'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { useCharacter, useUpdateCharacter } from '@/lib/hooks/characters';
import { useSpells } from '@/lib/hooks/spells';

interface KnownSpellsEditorProps {
    campaignId: string;
    characterId: string;
}

export function KnownSpellsEditor({
    campaignId,
    characterId,
}: KnownSpellsEditorProps) {
    const t = useTranslations('wfrpMagic.ui.sheet.known');

    const { data: character } = useCharacter(campaignId, characterId);

    const { data: spells = [] } = useSpells(campaignId);

    const update = useUpdateCharacter(campaignId, characterId, {
        awaitInvalidation: true,
    });

    if (!character) return null;

    const known = (character.knownSpells as string[] | null) ?? [];

    const wfrpSpells = spells.filter((s) => s.casting?.magic);

    const byId = new Map(spells.map((s) => [s.id, s]));

    const save = (next: string[]) => void update.mutateAsync({ knownSpells: next }).catch(() => undefined);

    const available = wfrpSpells.filter((s) => !known.includes(s.id));

    return (
        <HudSection
            title={t('title')}
            action={
                available.length > 0 && (
                    <SelectField
                        value=""
                        disabled={update.isPending}
                        onValueChange={(id) => id && save([...known, id])}
                        placeholder={t('add')}
                        options={available.map((s) => ({
                            value: s.id,
                            label: s.name,
                        }))}
                        triggerClassName="w-[200px]"
                    />
                )
            }
        >
            {known.length === 0 ? (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            ) : (
                <ul className="flex flex-wrap gap-2">
                    {known.map((id) => (
                        <li
                            key={id}
                            className="flex items-center gap-1 rounded-lg bg-hud-field px-3 py-1 text-sm"
                        >
                            {byId.get(id)?.name ?? id}
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-5 w-5 p-0"
                                aria-label={t('remove')}
                                disabled={update.isPending}
                                onClick={() =>
                                    save(known.filter((k) => k !== id))
                                }
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
        </HudSection>
    );
}
