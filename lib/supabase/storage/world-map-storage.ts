import { LORE_UPLOAD_PREFIX } from '@/lib/constants/campaign/lore';
import {
    LOCATION_UPLOAD_PREFIX,
    MAX_WORLD_MAP_BYTES,
    TERRAIN_MASK_UPLOAD_PREFIX,
    WORLD_MAP_FORMATS,
    WORLD_MAP_UPLOAD_TYPES,
    WORLD_MAPS_BUCKET,
} from '@/lib/constants/campaign/world';
import { UNIT_PROFILE_UPLOAD_PREFIX } from '@/lib/constants/content/unit-profile';
import { SPELL_PROFILE_UPLOAD_PREFIX } from '@/lib/constants/spells/profile';
import { imageBucketStorage } from '@/lib/supabase/storage/image-bucket-storage';
import type { WorldUploadRequest } from '@/types/campaign/world';

const worldMaps = imageBucketStorage({
    bucket: WORLD_MAPS_BUCKET,
    maxBytes: MAX_WORLD_MAP_BYTES,
    formats: WORLD_MAP_FORMATS,
    bucketTypes: WORLD_MAP_UPLOAD_TYPES,
    logTag: 'world-maps',
});

export const createWorldMapUploadTicket = (
    campaignId: string,
    contentType: WorldUploadRequest['contentType']
) => worldMaps.createTicket(campaignId, contentType);
export const ownedWorldMapPath = worldMaps.ownedPath;
export const removeWorldMapFiles = worldMaps.remove;

const locationOwner = (campaignId: string) =>
    `${campaignId}/${LOCATION_UPLOAD_PREFIX}`;

export const createLocationUploadTicket = (
    campaignId: string,
    contentType: WorldUploadRequest['contentType']
) => worldMaps.createTicket(locationOwner(campaignId), contentType);
export const ownedLocationPath = (campaignId: string, url: string) =>
    worldMaps.ownedPath(locationOwner(campaignId), url);
export const removeLocationFiles = (campaignId: string, urls: string[]) =>
    worldMaps.remove(locationOwner(campaignId), urls);
export const listLocationFiles = (campaignId: string) =>
    worldMaps.list(locationOwner(campaignId));
export const removeLocationObjects = (campaignId: string, names: string[]) =>
    worldMaps.removeNames(locationOwner(campaignId), names);

const unitProfileOwner = (campaignId: string) =>
    `${campaignId}/${UNIT_PROFILE_UPLOAD_PREFIX}`;

export const createUnitProfileUploadTicket = (
    campaignId: string,
    contentType: WorldUploadRequest['contentType']
) => worldMaps.createTicket(unitProfileOwner(campaignId), contentType);
export const ownedUnitProfilePath = (campaignId: string, url: string) =>
    worldMaps.ownedPath(unitProfileOwner(campaignId), url);
export const listUnitProfileFiles = (campaignId: string) =>
    worldMaps.list(unitProfileOwner(campaignId));
export const removeUnitProfileObjects = (campaignId: string, names: string[]) =>
    worldMaps.removeNames(unitProfileOwner(campaignId), names);

const spellProfileOwner = (campaignId: string) =>
    `${campaignId}/${SPELL_PROFILE_UPLOAD_PREFIX}`;

export const createSpellProfileUploadTicket = (
    campaignId: string,
    contentType: WorldUploadRequest['contentType']
) => worldMaps.createTicket(spellProfileOwner(campaignId), contentType);
export const ownedSpellProfilePath = (campaignId: string, url: string) =>
    worldMaps.ownedPath(spellProfileOwner(campaignId), url);
export const listSpellProfileFiles = (campaignId: string) =>
    worldMaps.list(spellProfileOwner(campaignId));
export const removeSpellProfileObjects = (campaignId: string, names: string[]) =>
    worldMaps.removeNames(spellProfileOwner(campaignId), names);

const loreOwner = (campaignId: string) => `${campaignId}/${LORE_UPLOAD_PREFIX}`;

export const createLoreUploadTicket = (
    campaignId: string,
    contentType: WorldUploadRequest['contentType']
) => worldMaps.createTicket(loreOwner(campaignId), contentType);
export const ownedLorePath = (campaignId: string, url: string) =>
    worldMaps.ownedPath(loreOwner(campaignId), url);
export const listLoreFiles = (campaignId: string) =>
    worldMaps.list(loreOwner(campaignId));
export const removeLoreObjects = (campaignId: string, names: string[]) =>
    worldMaps.removeNames(loreOwner(campaignId), names);

const terrainMaskOwner = (campaignId: string) =>
    `${campaignId}/${TERRAIN_MASK_UPLOAD_PREFIX}`;

export const createTerrainMaskUploadTicket = (
    campaignId: string,
    contentType: WorldUploadRequest['contentType']
) => worldMaps.createTicket(terrainMaskOwner(campaignId), contentType);
export const ownedTerrainMaskPath = (campaignId: string, url: string) =>
    worldMaps.ownedPath(terrainMaskOwner(campaignId), url);
export const removeTerrainMaskFiles = (campaignId: string, urls: string[]) =>
    worldMaps.remove(terrainMaskOwner(campaignId), urls);
export const listTerrainFiles = (campaignId: string) =>
    worldMaps.list(terrainMaskOwner(campaignId));
export const removeTerrainObjects = (campaignId: string, names: string[]) =>
    worldMaps.removeNames(terrainMaskOwner(campaignId), names);
