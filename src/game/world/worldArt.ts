import type { BuildingId } from '@/data/buildings';
import type { NpcId } from '@/data/npcs';
import type { RolePropId } from '../assets/placeholders/villageFx';
import { TEXTURE_KEYS, type TextureKey } from '../config/assetKeys';
import { BUILDING_SIZES, type BuildingSize, type PropType } from './footprints';

/** Game-only presentation of each portfolio building. */
export interface BuildingArt extends BuildingSize {
  texture: TextureKey;
}

const TEXTURES: Record<BuildingId, TextureKey> = {
  'my-home': TEXTURE_KEYS.bldHome,
  'projects-workshop': TEXTURE_KEYS.bldWorkshop,
  'developers-forge': TEXTURE_KEYS.bldForge,
  'testing-lab': TEXTURE_KEYS.bldLab,
  'knowledge-library': TEXTURE_KEYS.bldLibrary,
  'vlog-house': TEXTURE_KEYS.bldVlog,
  castle: TEXTURE_KEYS.bldCastle,
};

// Typed against BuildingId so a new building cannot be added without a size.
const SIZES: Record<BuildingId, BuildingSize> = BUILDING_SIZES;

export const BUILDING_ART = Object.fromEntries(
  (Object.keys(TEXTURES) as BuildingId[]).map((id) => [id, { ...SIZES[id], texture: TEXTURES[id] }]),
) as Record<BuildingId, BuildingArt>;

/** Named villagers: their sheet and the prop they busy themselves with (ROLE_PROPS in placeholders/villageFx.ts). */
export const NPC_ART: Record<NpcId, { texture: TextureKey; role: { texture: TextureKey; prop: RolePropId } }> = {
  guide: { texture: TEXTURE_KEYS.npcGuide, role: { texture: TEXTURE_KEYS.roleGuide, prop: 'guide' } },
  'workshop-keeper': { texture: TEXTURE_KEYS.npcWorkshopKeeper, role: { texture: TEXTURE_KEYS.roleWorkshopKeeper, prop: 'workshopKeeper' } },
  'qa-engineer': { texture: TEXTURE_KEYS.npcQaEngineer, role: { texture: TEXTURE_KEYS.roleQaEngineer, prop: 'qaEngineer' } },
  librarian: { texture: TEXTURE_KEYS.npcLibrarian, role: { texture: TEXTURE_KEYS.roleLibrarian, prop: 'librarian' } },
  'video-creator': { texture: TEXTURE_KEYS.npcVideoCreator, role: { texture: TEXTURE_KEYS.roleVideoCreator, prop: 'videoCreator' } },
};

export const PROP_TEXTURES: Record<PropType, TextureKey> = {
  oak: TEXTURE_KEYS.propOak,
  pine: TEXTURE_KEYS.propPine,
  apple: TEXTURE_KEYS.propApple,
  bush: TEXTURE_KEYS.propBush,
  rock: TEXTURE_KEYS.propRock,
  stump: TEXTURE_KEYS.propStump,
  fountain: TEXTURE_KEYS.propFountain,
  well: TEXTURE_KEYS.propWell,
  bench: TEXTURE_KEYS.propBench,
  lamp: TEXTURE_KEYS.propLamp,
  stall: TEXTURE_KEYS.propStall,
  crate: TEXTURE_KEYS.crate,
  barrel: TEXTURE_KEYS.barrel,
  hay: TEXTURE_KEYS.propHay,
  scarecrow: TEXTURE_KEYS.propScarecrow,
  beehive: TEXTURE_KEYS.propBeehive,
  waterwheel: TEXTURE_KEYS.propWaterwheel,
  cottage: TEXTURE_KEYS.propCottage,
};
