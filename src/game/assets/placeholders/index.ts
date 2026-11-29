import type Phaser from 'phaser';
import { TEXTURE_KEYS, type TextureKey } from '../../config/assetKeys';
import type { Painter } from './types';
import { paintVillageTiles } from './villageTiles';
import { LAMP_LIGHT, PROP_PAINTERS } from './topdownProps';
import { castle, cottage, forge, home, lab, library, vlog, workshop, type TextureLight } from './topdownBuildings';
import { paintPlayer } from './player';
import { VILLAGER_PAINTERS } from './npcs';
import { paintBall, paintFishingRod } from './fishingRod';
import { animalPainter } from './animals';
import { paintDust, paintSplash } from './effects';
import { paintBanana, paintBananaPeel, paintFirefly, paintGlow, paintLantern, paintLeaves, paintSleep, paintMist, paintPixel, paintSparkle, paintStar, rolePropPainter } from './villageFx';
import { gradedGraphics } from './colorGrade';
import { paintBarrel, paintCrate, paintPromptKey, paintSignpost } from './objects';

const prop = (type: keyof typeof PROP_PAINTERS): Painter => {
  const painter = PROP_PAINTERS[type];
  if (!painter) throw new Error(`No painter for prop "${type}"`);
  return painter;
};

/**
 * TEMPORARY PLACEHOLDER ART
 * -------------------------
 * Every texture key has a painter here, so the game is fully playable before real
 * art exists. A painter is skipped when a real file with the same key was loaded
 * (see IMAGE_ASSETS / SPRITESHEET_ASSETS in config/assetKeys.ts).
 */
const PAINTERS: Record<TextureKey, Painter> = {
  [TEXTURE_KEYS.villageTiles]: paintVillageTiles,
  [TEXTURE_KEYS.propOak]: prop('oak'),
  [TEXTURE_KEYS.propPine]: prop('pine'),
  [TEXTURE_KEYS.propApple]: prop('apple'),
  [TEXTURE_KEYS.propBush]: prop('bush'),
  [TEXTURE_KEYS.propRock]: prop('rock'),
  [TEXTURE_KEYS.propStump]: prop('stump'),
  [TEXTURE_KEYS.propFountain]: prop('fountain'),
  [TEXTURE_KEYS.propWell]: prop('well'),
  [TEXTURE_KEYS.propBench]: prop('bench'),
  [TEXTURE_KEYS.propLamp]: prop('lamp'),
  [TEXTURE_KEYS.propStall]: prop('stall'),
  [TEXTURE_KEYS.propHay]: prop('hay'),
  [TEXTURE_KEYS.propScarecrow]: prop('scarecrow'),
  [TEXTURE_KEYS.propBeehive]: prop('beehive'),
  [TEXTURE_KEYS.propWaterwheel]: prop('waterwheel'),
  [TEXTURE_KEYS.propCottage]: prop('cottage'),
  [TEXTURE_KEYS.signpost]: paintSignpost,
  [TEXTURE_KEYS.crate]: paintCrate,
  [TEXTURE_KEYS.barrel]: paintBarrel,
  [TEXTURE_KEYS.promptKey]: paintPromptKey,
  [TEXTURE_KEYS.bldHome]: home,
  [TEXTURE_KEYS.bldWorkshop]: workshop,
  [TEXTURE_KEYS.bldForge]: forge,
  [TEXTURE_KEYS.bldLab]: lab,
  [TEXTURE_KEYS.bldLibrary]: library,
  [TEXTURE_KEYS.bldVlog]: vlog,
  [TEXTURE_KEYS.bldCastle]: castle,
  [TEXTURE_KEYS.player]: paintPlayer,
  ...VILLAGER_PAINTERS,
  [TEXTURE_KEYS.fishingRod]: paintFishingRod,
  [TEXTURE_KEYS.ball]: paintBall,
  [TEXTURE_KEYS.animalChicken]: animalPainter('chicken'),
  [TEXTURE_KEYS.animalDuck]: animalPainter('duck'),
  [TEXTURE_KEYS.animalDog]: animalPainter('dog'),
  [TEXTURE_KEYS.animalCat]: animalPainter('cat'),
  [TEXTURE_KEYS.animalSheep]: animalPainter('sheep'),
  [TEXTURE_KEYS.fxSplash]: paintSplash,
  [TEXTURE_KEYS.fxDust]: paintDust,
  [TEXTURE_KEYS.fxLeaf]: paintLeaves,
  [TEXTURE_KEYS.fxStar]: paintStar,
  [TEXTURE_KEYS.fxPixel]: paintPixel,
  [TEXTURE_KEYS.fxFirefly]: paintFirefly,
  [TEXTURE_KEYS.fxSparkle]: paintSparkle,
  [TEXTURE_KEYS.fxMist]: paintMist,
  [TEXTURE_KEYS.fxGlow]: paintGlow,
  [TEXTURE_KEYS.lantern]: paintLantern,
  [TEXTURE_KEYS.fxSleep]: paintSleep,
  [TEXTURE_KEYS.banana]: paintBanana,
  [TEXTURE_KEYS.bananaPeel]: paintBananaPeel,
  [TEXTURE_KEYS.roleGuide]: rolePropPainter('guide'),
  [TEXTURE_KEYS.roleWorkshopKeeper]: rolePropPainter('workshopKeeper'),
  [TEXTURE_KEYS.roleQaEngineer]: rolePropPainter('qaEngineer'),
  [TEXTURE_KEYS.roleLibrarian]: rolePropPainter('librarian'),
  [TEXTURE_KEYS.roleVideoCreator]: rolePropPainter('videoCreator'),
};

export type { TextureLight };

/**
 * Light sources painted into textures (windows, lamp heads, fires), by texture
 * key; the time-of-day lighting lights them up at night (systems/DayCycle.ts).
 */
export const TEXTURE_LIGHTS: Partial<Record<TextureKey, readonly TextureLight[]>> = {
  [TEXTURE_KEYS.bldHome]: home.lights,
  [TEXTURE_KEYS.bldWorkshop]: workshop.lights,
  [TEXTURE_KEYS.bldForge]: forge.lights,
  [TEXTURE_KEYS.bldLab]: lab.lights,
  [TEXTURE_KEYS.bldLibrary]: library.lights,
  [TEXTURE_KEYS.bldVlog]: vlog.lights,
  [TEXTURE_KEYS.bldCastle]: castle.lights,
  [TEXTURE_KEYS.propCottage]: cottage.lights,
  [TEXTURE_KEYS.propLamp]: [LAMP_LIGHT],
};

/**
 * Paints a texture from a Painter (skipped if the key already exists) and slices
 * frames. Colours go through the village colour grade (colorGrade.ts).
 */
export function paintTexture(scene: Phaser.Scene, key: string, paint: Painter): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  const result = paint(gradedGraphics(g));
  g.generateTexture(key, result.width, result.height);
  g.destroy();

  if (result.frameWidth && result.frameHeight) {
    const texture = scene.textures.get(key);
    const columns = Math.floor(result.width / result.frameWidth);
    for (let i = 0; i < columns; i += 1) {
      texture.add(i, 0, i * result.frameWidth, 0, result.frameWidth, result.frameHeight);
    }
  }
}

export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  for (const [key, paint] of Object.entries(PAINTERS)) paintTexture(scene, key, paint);
}
