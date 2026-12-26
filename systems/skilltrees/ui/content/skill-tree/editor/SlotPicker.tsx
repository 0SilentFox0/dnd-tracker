import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { type LibrarySkill, SlotPickerOption } from './SlotPickerOption';

import { HUD_SURFACE } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useLastDefined } from '@/lib/hooks/common';
import { matchesQuery } from '@/lib/utils/common/format/text-search';
import type { CellRef } from '@/systems/skilltrees/rules/progression';

export function SlotPicker({
    target,
    current,
    skills,
    usedAt,
    onPick,
    onClose,
}: {
    target: { ref: CellRef; label: string } | null;
    current: string | null;
    skills: LibrarySkill[];
    usedAt: (skillId: string) => string | null;
    onPick: (skillId: string | null) => void;
    onClose: () => void;
}) {
    const t = useTranslations('skillTree.picker');

    const tc = useTranslations('common.actions');

    const [query, setQuery] = useState('');

    const [all, setAll] = useState(false);

    const [selected, setSelected] = useState<string | null>(current);

    const shown = useLastDefined(target);

    if (!shown) return null;

    const { ref } = shown;

    const byScope = (s: LibrarySkill) => {
        if (all || ref.kind === 'ultimate') return true;

        if (ref.kind === 'racial') return !s.mainSkillId;

        return s.mainSkillId === ref.branchId;
    };

    const list = skills
        .filter(byScope)
        .filter((s) => matchesQuery([s.name], query));

    return (
        <Presence show={!!target}>
            {(open) => (
                <ResponsiveDialog
                    open={open}
                    onOpenChange={(o) => !o && onClose()}
                    title={shown.label}
                    className={HUD_SURFACE}
                    footer={
                        <>
                            <Button
                                variant="outline"
                                onClick={() => onPick(null)}
                                disabled={!current}
                            >
                                {tc('remove')}
                            </Button>
                            <Button
                                onClick={() => selected && onPick(selected)}
                                disabled={!selected || selected === current}
                            >
                                {t('place')}
                            </Button>
                        </>
                    }
                >
                    <Input
                        className="mb-2 h-9 w-full border border-[#4a4036] bg-transparent px-2"
                        aria-label={t('search')}
                        placeholder={t('search')}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    <Label
                        variant="plain"
                        className="mb-2 flex items-center gap-2 text-xs"
                    >
                        <Checkbox
                            checked={all}
                            onCheckedChange={(v) => setAll(v === true)}
                        />{' '}
                        {t('all')}
                    </Label>
                    <ul
                        role="listbox"
                        aria-label={t('listLabel')}
                        className="max-h-80 overflow-y-auto"
                    >
                        {list.map((s) => (
                            <SlotPickerOption
                                key={s.id}
                                skill={s}
                                selected={selected === s.id}
                                used={s.id !== current ? usedAt(s.id) : null}
                                onSelect={() => setSelected(s.id)}
                            />
                        ))}
                    </ul>
                </ResponsiveDialog>
            )}
        </Presence>
    );
}
