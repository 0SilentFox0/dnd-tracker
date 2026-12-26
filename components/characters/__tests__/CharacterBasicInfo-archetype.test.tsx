// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CharacterBasicInfo } from '@/components/characters/basic/CharacterBasicInfo';
import {
    HERO_KINDS,
    type HeroKind,
} from '@/lib/constants/characters/hero-kinds';
import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';

vi.mock('@/components/common/fields/ImageUpload', () => ({
    ImageUpload: () => <span />,
}));

const basicInfo = {
    data: { ...defaultCharacterFormData.basicInfo, type: 'player' },
    set: vi.fn(),
};

const show = (archetypes?: readonly HeroKind[]) =>
    render(
        <CharacterBasicInfo
            basicInfo={basicInfo as never}
            races={[]}
            archetypes={archetypes}
        />
    );

describe('CharacterBasicInfo archetype field', () => {
    afterEach(cleanup);

    it('is shown when the system names archetypes', () => {
        show(HERO_KINDS);

        expect(document.getElementById('archetype')).not.toBeNull();
    });

    it('is absent for a system without them', () => {
        show();

        expect(document.getElementById('archetype')).toBeNull();
    });
});
