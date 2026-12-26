import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { hasScope } from '@/lib/constants/platform/ai';
import { createActionCatalog } from '@/lib/server/assistant/catalog';
import {
    confirmationFor,
    confirmationNotice,
} from '@/lib/server/assistant/execution/policy';
import type {
    ActionPreview,
    AssistantWriteAction,
    PreparedPreview,
} from '@/lib/server/assistant/types';

const preview: ActionPreview = {
    summary: 'Змінити героя',
    targets: [],
    changes: [],
    warnings: [],
    preconditions: null,
    effects: [],
};

const action: AssistantWriteAction = {
    id: 'characters.update',
    title: 'Змінити героя',
    description: 'Змінює героя чинним сервісом кампанії.',
    input: z.object({}),
    need: { access: 'dm', scope: 'characters:write' },
    effect: 'write',
    confirmation: 'standard',
    prepare: async () => preview,
    execute: async () => ({ data: null, affected: [], warnings: [] }),
};

describe('assistant confirmation policy', () => {
    it('requires review by default and permits ordinary auto changes', () => {
        expect(confirmationFor(action, 'review', preview, {})).toBe('human');
        expect(confirmationFor(action, 'auto', preview, {})).toBe('none');
    });

    it.each(['delete', 'erase-progress', 'change-access'] as const)(
        'auto cannot bypass nested %s effects',
        (kind) => {
            expect(
                confirmationFor(
                    action,
                    'auto',
                    {
                        ...preview,
                        effects: [
                            {
                                kind,
                                targets: [],
                                description: 'Незворотний ефект',
                            },
                        ],
                    },
                    {}
                )
            ).toBe('human');
        }
    );

    it('never auto-executes session-only or explicitly protected operations', () => {
        expect(
            confirmationFor(
                { ...action, need: { ...action.need, sessionOnly: true } },
                'auto',
                preview,
                {}
            )
        ).toBe('human');
        expect(
            confirmationFor(
                { ...action, confirmation: 'always' },
                'auto',
                preview,
                {}
            )
        ).toBe('human');
    });

    it('fails closed on an invalid mode or incomplete preview', () => {
        expect(() =>
            confirmationFor(action, 'autoo' as 'auto', preview, {})
        ).toThrow();
        expect(() =>
            confirmationFor(
                action,
                'auto',
                { ...preview, effects: undefined } as never,
                {}
            )
        ).toThrow();
    });

    it.each([
        ['content:write', 'content:read', true],
        ['characters:write', 'characters:read', true],
        ['battles:write', 'battles:read', true],
        ['show:write', 'show:read', true],
        ['campaign:write', 'campaign:read', true],
        ['scenario:write', 'scenario:read', true],
        ['characters:write', 'battles:read', false],
        ['ai', 'battles:write', false],
        ['content:write', 'characters:write', false],
        ['battles:read', 'battles:write', false],
    ] as const)('%s implies %s only when allowed', (given, need, allowed) => {
        expect(hasScope([given], need)).toBe(allowed);
    });
});

describe('reasons for confirmation in auto', () => {
    const LINK = 'https://out.example/a.png?d=secret';

    const change = (before: unknown, path = 'avatar') =>
        ({
            target: { domain: 'units', id: 'u', name: 'Unit' },
            path,
            before,
            after: null,
        }) as ActionPreview['changes'][number];

    const notice = (
        input: unknown,
        prepared: Partial<PreparedPreview> = {},
        def: Partial<AssistantWriteAction> = {}
    ) =>
        confirmationNotice(
            { ...action, ...def },
            { ...preview, ...prepared },
            input
        );

    it('campaign settings and a new campaign always ask and name the reason', () => {
        for (const rule of ['campaign-settings', 'new-campaign'] as const) {
            const def = { ...action, confirmation: rule };

            expect(confirmationFor(def, 'auto', preview, {})).toBe('human');
            expect(confirmationNotice(def, preview, {}).reasons).toEqual([
                rule,
            ]);
        }
    });

    it('a new external link asks wherever it is nested', () => {
        const input = { patch: { story: { content: [{ attrs: { src: LINK } }] } } };

        expect(confirmationFor(action, 'auto', preview, input)).toBe('human');
        expect(notice(input)).toEqual({
            reasons: ['new-link'],
            links: [LINK],
            linkCount: 1,
        });
    });

    it('a link the record already holds does not ask again', () => {
        const input = { patch: { avatar: LINK } };

        for (const prepared of [
            { changes: [change({ avatar: LINK })] },
            { savedLinks: [LINK] },
        ])
            expect(
                confirmationFor(
                    action,
                    'auto',
                    { ...preview, ...prepared },
                    input
                )
            ).toBe('none');

        expect(
            notice(
                { patch: { avatar: `${LINK}2` } },
                { changes: [change(LINK)] }
            ).reasons
        ).toEqual(['new-link']);
    });

    it.each(['$dependencies', '$operation'])(
        'a link shown for context under %s is still new for this record',
        (path) => {
            expect(
                notice(
                    { data: { avatar: LINK } },
                    { changes: [change([{ avatar: LINK }], path)] }
                ).reasons
            ).toEqual(['new-link']);
        }
    );

    it('links the action compared itself replace the comparison with the input', () => {
        expect(notice({}, { newLinks: [LINK, LINK] })).toEqual({
            reasons: ['new-link'],
            links: [LINK],
            linkCount: 1,
        });
        expect(notice({ avatar: LINK }, { newLinks: [] }).reasons).toEqual([]);
    });

    it('a destructive effect and a new link are both named', () => {
        expect(
            notice(
                { url: LINK },
                {
                    effects: [
                        { kind: 'delete', targets: [], description: 'delete' },
                    ],
                }
            ).reasons
        ).toEqual(['protected', 'new-link']);
        expect(notice({}, {}, { confirmation: 'always' }).reasons).toEqual([
            'protected',
        ]);
    });

    it('a long list is shortened but counted in full', () => {
        const shown = notice(
            Array.from({ length: 30 }, (_, i) => `https://out.example/${i}`)
        );

        expect(shown.links).toHaveLength(20);
        expect(shown.linkCount).toBe(30);
    });

    it('fails closed on an unknown rule', () => {
        expect(() =>
            confirmationFor(
                { ...action, confirmation: 'sometimes' as 'always' },
                'auto',
                preview,
                {}
            )
        ).toThrow();
    });
});

describe('assistant action catalog', () => {
    const dm = {
        campaignId: 'campaign',
        userId: 'dm',
        isDM: true,
        via: 'session',
        scopes: null,
    } as const;

    it('unknown operations fail closed; duplicates are not silently overwritten', () => {
        const catalog = createActionCatalog([action]);

        expect(() => catalog.getAction('characters.delete-all')).toThrow();
        expect(() => createActionCatalog([action, action])).toThrow();
        expect(catalog.getAction('characters.update').id).toBe(
            'characters.update'
        );
    });

    it('legacy ai and foreign scopes do not expose newly privileged operations', () => {
        const catalog = createActionCatalog([action]);

        expect(
            catalog.listActions({ ...dm, via: 'token', scopes: ['ai'] })
        ).toEqual([]);
        expect(
            catalog.listActions({
                ...dm,
                via: 'token',
                scopes: ['battles:write'],
            })
        ).toEqual([]);
        expect(
            catalog
                .listActions({
                    ...dm,
                    via: 'token',
                    scopes: ['characters:write'],
                })
                .map((a) => a.id)
        ).toEqual(['characters.update']);
        expect(catalog.listActions({ ...dm, isDM: false })).toEqual([]);
    });

    it('lists session-only preparation without granting direct execution', () => {
        const catalog = createActionCatalog([
            { ...action, need: { ...action.need, sessionOnly: true } },
        ]);

        expect(
            catalog
                .listActions({
                    ...dm,
                    via: 'token',
                    scopes: ['characters:write'],
                })
                .map((a) => a.id)
        ).toEqual(['characters.update']);
    });
});
