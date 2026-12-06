'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dices, Plus, Trash2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    LOCATION_ROLL_ROW_MAX,
    LOCATION_ROLL_ROWS_MAX,
    LOCATION_ROLL_TABLES_MAX,
    LOCATION_ROLL_TITLE_MAX,
} from '@/lib/constants/world';
import { shortId } from '@/lib/utils/common/short-id';
import { parseRollRows, pickRollRow } from '@/lib/utils/world/roll-table';
import type { LocationRollTable } from '@/types/world-location';

const capRows = (text: string) =>
    parseRollRows(text)
        .slice(0, LOCATION_ROLL_ROWS_MAX)
        .map((r) => r.slice(0, LOCATION_ROLL_ROW_MAX));

function RollTableEditor({
    table,
    onChange,
    onRemove,
}: {
    table: LocationRollTable;
    onChange: (next: LocationRollTable) => void;
    onRemove: () => void;
}) {
    const t = useTranslations('worldLocation.rolls');

    const [text, setText] = useState(table.rows.join('\n'));

    const rowsKey = table.rows.join('\n');

    if (capRows(text).join('\n') !== rowsKey) setText(rowsKey);

    const [result, setResult] = useState<string | null>(null);

    return (
        <div className="space-y-2 rounded-sm p-2 shadow-[inset_0_0_0_1px_var(--color-hud-line)]">
            <div className="flex items-center gap-2">
                <Input
                    value={table.title}
                    maxLength={LOCATION_ROLL_TITLE_MAX}
                    aria-label={t('title')}
                    placeholder={t('title')}
                    className="min-w-0 flex-1"
                    onChange={(e) => onChange({ ...table, title: e.target.value })}
                />
                <HudIconButton aria-label={t('remove')} onClick={onRemove}>
                    <Trash2 aria-hidden />
                </HudIconButton>
            </div>
            <Textarea
                value={text}
                aria-label={t('rows')}
                placeholder={t('rowsHint')}
                rows={4}
                onChange={(e) => {
                    setText(e.target.value);
                    onChange({
                        ...table,
                        rows: capRows(e.target.value),
                    });
                }}
            />
            <div className="flex items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    disabled={table.rows.length === 0}
                    onClick={() => setResult(pickRollRow(table.rows))}
                >
                    <Dices aria-hidden />
                    {t('roll')}
                </Button>
                {result ? (
                    <p className="text-sm" aria-live="polite">
                        {result}
                    </p>
                ) : null}
            </div>
        </div>
    );
}

export function RollTableBlock({
    tables,
    onChange,
}: {
    tables: LocationRollTable[];
    onChange: (next: LocationRollTable[]) => void;
}) {
    const t = useTranslations('worldLocation.rolls');

    return (
        <section className="space-y-2">
            <h3 className="hud-label">{t('heading')}</h3>
            {tables.map((table) => (
                <RollTableEditor
                    key={table.id}
                    table={table}
                    onChange={(next) =>
                        onChange(tables.map((x) => (x.id === table.id ? next : x)))
                    }
                    onRemove={() =>
                        onChange(tables.filter((x) => x.id !== table.id))
                    }
                />
            ))}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={tables.length >= LOCATION_ROLL_TABLES_MAX}
                onClick={() =>
                    onChange([...tables, { id: shortId(10), title: '', rows: [] }])
                }
            >
                <Plus aria-hidden />
                {t('add')}
            </Button>
        </section>
    );
}
