'use client';

import { useRef } from 'react';

import { isConflict, useManualSave } from './useManualSave';

import { useConflictChoice } from '@/lib/hooks/common/confirm/useConflictChoice';
import { useMounted } from '@/lib/hooks/common/page/useMounted';

export interface DocumentSave<TSent, TStored> {
    send(sent: TSent, expected: string): Promise<TStored>;
    read(sent: TSent): Promise<TStored | null>;
    versionOf(stored: TStored | null): string;
    /** The stored document is exactly what was sent. */
    holds(stored: TStored, sent: TSent): boolean;
    accept(stored: TStored, sent: TSent): void;
    /** A refusal because of a change made elsewhere; any 409 by default. */
    refused?(error: unknown): boolean;
    /** Nothing of the user's is in the refused write: the stored document is taken without asking. */
    untouched?(sent: TSent): boolean;
    question(): { title: string; description?: string };
    theirs(stored: TStored | null): void;
    /** What to write over `stored` when the user keeps theirs. */
    mine?(stored: TStored | null, sent: TSent): TSent;
    failed(error: unknown): void;
}

/** Manual saving of a whole document with a version, and the conflict question for it. */
export function useDocumentSave<TSent, TStored>(
    doc: DocumentSave<TSent, TStored>
) {
    const writes = useManualSave({});

    const choose = useConflictChoice();

    const open = useMounted();

    // ahead of the version the editor was seeded from between an answer and the render after it
    const base = useRef('');

    // read once after a 409: the conflict window shows the same answer the lost-save check looked at
    const seen = useRef<TStored | null>(null);

    const write = (sent: TSent) =>
        writes.save<TStored>({
            send: () => {
                seen.current = null;

                return doc.send(sent, base.current);
            },
            landed: async () => {
                seen.current = await doc.read(sent);

                return seen.current && doc.holds(seen.current, sent)
                    ? seen.current
                    : null;
            },
            accept: (stored) => {
                base.current = doc.versionOf(stored);
                doc.accept(stored, sent);

                return {};
            },
        });

    const fail = (error: unknown) => {
        doc.failed(error);

        return false;
    };

    const resolve = async (sent: TSent, error: unknown): Promise<boolean> => {
        const stored = seen.current ?? (await doc.read(sent));

        if (doc.untouched?.(sent)) {
            doc.theirs(stored);

            return true;
        }

        if (!open.current) return fail(error);

        const choice = await choose(doc.question());

        if (choice === 'theirs') doc.theirs(stored);

        if (choice !== 'mine') return false;

        // the fresh version stays the base if the retry fails for another reason
        base.current = doc.versionOf(stored);
        await write(doc.mine?.(stored, sent) ?? sent);

        return true;
    };

    return async (sent: TSent, from: string): Promise<boolean> => {
        base.current = from;

        try {
            await write(sent);

            return true;
        } catch (error) {
            return (doc.refused ?? isConflict)(error)
                ? resolve(sent, error).catch(fail)
                : fail(error);
        }
    };
}
