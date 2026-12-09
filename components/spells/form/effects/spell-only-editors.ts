import type { ComponentType } from 'react';

import { AnchoredZoneEditor } from './editors/AnchoredZoneEditor';
import { AskDmEditor } from './editors/AskDmEditor';
import { BurstEditor } from './editors/BurstEditor';
import { ChooseOneEditor } from './editors/ChooseOneEditor';
import { CreateTerrainEditor } from './editors/CreateTerrainEditor';
import { DisperseZonesEditor } from './editors/DisperseZonesEditor';
import { FogSightEditor } from './editors/FogSightEditor';
import { GrantAbilityEditor } from './editors/GrantAbilityEditor';
import { GrantCastEditor } from './editors/GrantCastEditor';
import { GrantSpellEditor } from './editors/GrantSpellEditor';
import { HitRiderEditor } from './editors/HitRiderEditor';
import { InputDiceEditor } from './editors/InputDiceEditor';
import { InterruptCastEditor } from './editors/InterruptCastEditor';
import { MoveSelfEditor } from './editors/MoveSelfEditor';
import { MoveSummonEditor } from './editors/MoveSummonEditor';
import { NaturalWeaponEditor } from './editors/NaturalWeaponEditor';
import { PhantomEditor } from './editors/PhantomEditor';
import { SetWeatherEditor } from './editors/SetWeatherEditor';
import { SheetEffectEditor } from './editors/SheetEffectEditor';
import { ShowTokensEditor } from './editors/ShowTokensEditor';
import { SummonInlineEditor } from './editors/SummonInlineEditor';
import { SuppressConditionsEditor } from './editors/SuppressConditionsEditor';
import { TeleportSelfEditor } from './editors/TeleportSelfEditor';
import { TransformEditor } from './editors/TransformEditor';
import { WeaponOverrideEditor } from './editors/WeaponOverrideEditor';
import { WorldTravelEditor } from './editors/WorldTravelEditor';
import type { SpellOnlyEditorProps } from './spell-only-types';

import type { SpellOnlyKind } from '@/lib/utils/spells/editor/spell-only';

type EditorMap = {
    [K in SpellOnlyKind]?: ComponentType<SpellOnlyEditorProps<K>>;
};

export const SPELL_ONLY_EDITORS: EditorMap = {
    chooseOne: ChooseOneEditor,
    inputDice: InputDiceEditor,
    moveSelf: MoveSelfEditor,
    teleportSelf: TeleportSelfEditor,
    burst: BurstEditor,
    grantSpell: GrantSpellEditor,
    moveSummon: MoveSummonEditor,
    phantom: PhantomEditor,
    interruptCast: InterruptCastEditor,
    sheetEffect: SheetEffectEditor,
    askDm: AskDmEditor,
    createTerrain: CreateTerrainEditor,
    transform: TransformEditor,
    hitRider: HitRiderEditor,
    grantAbility: GrantAbilityEditor,
    grantCast: GrantCastEditor,
    anchoredZone: AnchoredZoneEditor,
    summonInline: SummonInlineEditor,
    naturalWeapon: NaturalWeaponEditor,
    weaponOverride: WeaponOverrideEditor,
    suppressConditions: SuppressConditionsEditor,
    revealFog: FogSightEditor,
    remoteSensor: FogSightEditor,
    showTokens: ShowTokensEditor,
    setWeather: SetWeatherEditor,
    disperseZones: DisperseZonesEditor,
    worldTravel: WorldTravelEditor,
};
