// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAddParticipantForm } from '../useAddParticipantForm';

vi.mock('@/lib/hooks/characters', () => ({
    useCharacters: () => ({
        data: [
            { id: 'in', name: 'In' },
            { id: 'res', name: 'Reserved' },
            { id: 'free', name: 'Free' },
        ],
    }),
}));

vi.mock('@/lib/hooks/units', () => ({
    useUnitPicker: () => ({ unitId: '', reset: vi.fn() }),
}));

const hero = (sourceId: string) => ({
    basicInfo: { sourceId, sourceType: 'character' },
});

describe('useAddParticipantForm', () => {
    it('does not offer a hero who is on the field or in the reserve', () => {
        const { result } = renderHook(() =>
            useAddParticipantForm({
                campaignId: 'c1',
                open: true,
                onOpenChange: vi.fn(),
                onAdd: vi.fn(),
                inBattle: [hero('in'), hero('res')] as never,
            })
        );

        expect(result.current.characters.map((c) => c.id)).toEqual(['free']);
    });
});
