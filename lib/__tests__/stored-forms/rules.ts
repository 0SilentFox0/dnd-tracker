import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { expect } from 'vitest';

import { db, type Row, type StoredForm, writeRow } from './harness';

import { useRulesForm } from '@/lib/hooks/campaigns/rules/useRulesForm';
import { updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import { parseRules } from '@/lib/utils/rules/schema';

export const rulesSent: Row[] = [];

export const loadedRules = { data: undefined as unknown };

const PACKS = path.join(process.cwd(), 'data/templates');

const stored = (pack: string) =>
    JSON.parse(
        fs.readFileSync(path.join(PACKS, pack, 'rules.json'), 'utf8')
    ) as Row;

const rows = {
    ...Object.fromEntries(
        fs
            .readdirSync(PACKS)
            .filter((p) => fs.existsSync(path.join(PACKS, p, 'rules.json')))
            .map((p) => [p, { rules: stored(p) }])
    ),
    'only the system': { rules: { system: { key: 'dnd5e' } } },
};

/**
 * The page sends only changed sections: the mocked server view differs in one section,
 * so setting the stored value of it sends that section through the real `save`.
 */
async function sendSection(data: Row, key: string, value: unknown) {
    const other =
        key === 'conditions'
            ? { custom: (data.conditions as Row).custom }
            : null;

    loadedRules.data = { ...data, [key]: other };

    const { result } = renderHook(() => useRulesForm('c1'));

    const sent = rulesSent.length;

    act(() => result.current.form!.set(key as never, value as never));
    await act(() => result.current.save());
    await waitFor(() => expect(rulesSent.length).toBe(sent + 1));
    cleanup();
}

const rulesForm: StoredForm = {
    name: 'campaign rules',
    endpoints: ['campaigns/[id]/rules PATCH'],
    rows,
    view: (row) => parseRules(row.rules),
    save: async (row, edit) => {
        rulesSent.length = 0;

        const data = parseRules(row.rules) as unknown as Row;

        for (const [key, value] of Object.entries(data)) {
            if (key === 'system' || value === undefined) continue;

            await sendSection(data, key, value);
        }

        if (edit)
            await sendSection(data, 'items', {
                ...(data.items as Row),
                attunementLimit: 5,
            });

        return [...rulesSent];
    },
    store: async (row, body) => {
        db.row = row;

        await updateCampaignRules(
            {
                campaignId: 'c1',
                userId: 'dm',
                isDM: true,
                via: 'session',
                scopes: null,
            },
            body as never
        );

        return db.row;
    },
    edit: (row) => {
        const data = parseRules(row.rules);

        return writeRow(row, {
            rules: { ...data, items: { ...data.items, attunementLimit: 5 } },
        });
    },
};

export const RULES_FORMS = [rulesForm];
