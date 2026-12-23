'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';

import {
    type SelectedSpell,
    SelectedSpellsList,
} from '@/components/spells/list/SelectedSpellsList';
import { SpellDropdownContent } from '@/components/spells/SpellDropdownContent';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    useSpellRefs,
    useSpellsByIds,
    useSpellSelection,
} from '@/lib/hooks/spells';

interface SpellMultiSelectProps {
    campaignId: string;
    selectedSpellIds: string[];
    onSelectionChange: (spellIds: string[]) => void;
}

export function SpellMultiSelect({
    campaignId,
    selectedSpellIds,
    onSelectionChange,
}: SpellMultiSelectProps) {
    const t = useTranslations('characters.spells');

    const {
        data: spells = [],
        isLoading: spellsLoading,
        error: spellsError,
    } = useSpellRefs(campaignId);

    const { data: details, error: detailsError } = useSpellsByIds(
        campaignId,
        selectedSpellIds,
        { keepPrevious: true }
    );

    const {
        open,
        setOpen,
        groupedSpells,
        selectedSpells,
        toggleSpell,
        removeSpell,
    } = useSpellSelection({
        spells,
        selectedSpellIds,
        onSelectionChange,
    });

    const cards = useMemo(() => {
        const byId = new Map(details?.map((spell) => [spell.id, spell]));

        return selectedSpells.map((ref): SelectedSpell => {
            const rules = byId.get(ref.id);

            return rules
                ? {
                      ...ref,
                      icon: rules.icon,
                      spellGroup: rules.spellGroup,
                      rules,
                  }
                : ref;
        });
    }, [selectedSpells, details]);

    const loadError = (error: unknown) => (
        <div className="text-sm text-destructive">
            {t('loadError', {
                message:
                    error instanceof Error ? error.message : t('unknownError'),
            })}
        </div>
    );

    if (spellsError) return loadError(spellsError);

    return (
        <div className="space-y-4">
            <DropdownMenu open={open} onOpenChange={setOpen}>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="outline"
                        className="w-full justify-between"
                        type="button"
                        disabled={spellsLoading}
                    >
                        <span>
                            {spellsLoading
                                ? t('loading')
                                : selectedSpells.length === 0
                                  ? t('choose')
                                  : t('selected', {
                                        count: selectedSpells.length,
                                    })}
                        </span>
                        <ChevronDown className="h-4 w-4 opacity-50" />
                    </Button>
                </DropdownMenuTrigger>
                <SpellDropdownContent
                    groupedSpells={groupedSpells}
                    selectedSpellIds={selectedSpellIds}
                    isLoading={spellsLoading}
                    onToggleSpell={toggleSpell}
                />
            </DropdownMenu>

            {detailsError && loadError(detailsError)}
            <SelectedSpellsList
                selectedSpells={cards}
                onRemoveSpell={removeSpell}
            />
        </div>
    );
}
