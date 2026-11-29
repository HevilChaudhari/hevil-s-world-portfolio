import Phaser from 'phaser';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { PAGES } from '@/data/pages';
import { NPCS, type NpcId } from '@/data/npcs';
import type { ReturnPoint } from '@/utils/villageReturn';
import { DEPTH, PALETTE, REGISTRY_KEYS, SCENE_KEYS } from '../config/constants';
import { MAP_ASSETS, TEXTURE_KEYS } from '../config/assetKeys';
import { CameraDirector } from '../camera/CameraDirector';
import { TEXTURE_LIGHTS, paintTexture } from '../assets/placeholders';
import { packTexturesIntoAtlas } from '../assets/textureAtlas';
import { signboardPainter } from '../assets/placeholders/signboard';
import { PROP_FRAMES } from '../assets/placeholders/topdownProps';
import { ROLE_PROPS } from '../assets/placeholders/villageFx';
import { Npc } from '../entities/Npc';
import { createAmbientVillagers } from '../entities/AmbientVillagers';
import { NameTag, SpeechBubble, TagMark } from '../entities/NameTag';
import { guideMarkPainter } from '../assets/placeholders/wayfinding';
import { Wayfinder } from '../systems/Wayfinder';
import { DoorGlow } from '../systems/DoorGlow';
import { WAYFINDING } from '../world/wayfinding';
import { createAnimals } from '../entities/Animals';
import { PLAYER_SIT, ensurePlayerSitTexture } from '../entities/playerSit';
import { SeatRegistry, benchSeats, type Seat } from '../world/benchSeats';
import { PLAYER_FEET_ROW, PLAYER_FRAME } from '../config/playerConfig';
import { buildWalkGrid, isFree, type WalkGrid } from '../maps/topdown/walkGrid';
import { Player } from '../entities/Player';
import { INTERACTABLE_KINDS } from '../interactions/interactableKinds';
import { InteractionSystem, type PlacedInteractable } from '../interactions/InteractionSystem';
import { TILE } from '../maps/topdown/tileIndex';
import { EXTRUDE, extrudeTileset } from '../maps/topdown/extrudeTileset';
import { TILE_LAYERS, collisionGrid, duckFits, parseVillageMap, solidRects, type Point, type TiledMapJson, type VillageMapData } from '../maps/topdown/villageMap';
import { EventBus } from '../systems/EventBus';
import { playBuildingEntry, playBuildingExit } from '../systems/BuildingEntry';
import { FallingLeaves } from '../systems/FallingLeaves';
import { DayCycle, LIGHT_MAP_KEY, type LitPane } from '../systems/DayCycle';
import { DayEffects } from '../systems/DayEffects';
import type { WorldLight } from '../world/lightMap';
import { parseTimeOverride } from '../world/timeOfDay';
import { FRAME_PACING, FramePacer, capFrameRate } from '../systems/framePacing';
import type { DisplayInfo } from '../camera/cameraZoom';
import { playSlip } from '../systems/PlayerSlip';
import type { Peel } from '../entities/BananaPeels';
import { OffscreenIndicators } from '../ui/OffscreenIndicators';
import { KeyboardInput, NEUTRAL_INTENT } from '../systems/KeyboardInput';
import { VirtualInput } from '../systems/VirtualInput';
import { BUILDING_SIZES, NPC_SOLID, SIGNPOST_SIZE } from '../world/footprints';
import { BUILDING_ART, NPC_ART, PROP_TEXTURES } from '../world/worldArt';

/** How far in front of a door / villager (px) the player reappears after visiting a page. */
const RETURN_OFFSET = 12;
/** Slow, gentle shimmer: the two water frames only shift soft highlights by 1 px. */
const WATER_FRAME_MS = 800;
/** Name shown above the player. */
const PLAYER_NAME = 'You';
/** Name tags sit this far above the feet (px). */
const PLAYER_TAG_HEIGHT = 35;
const VILLAGER_TAG_HEIGHT = 34;
const LAYER_DEPTHS = [DEPTH.ground, DEPTH.details, DEPTH.obstacles];
/** The "!" over villagers who give directions (until the player has talked to them). */
const GUIDE_MARK_KEY = 'fx-guide-mark';

/** The painted door of a building whose sprite stands at (x, y), for the entry/exit cutscenes. */
const doorRect = (building: BuildingId, x: number, y: number) => ({ x, y, width: BUILDING_ART[building].doorWidth, height: BUILDING_ART[building].doorHeight });

/**
 * The explorable top-down village, built from the Tiled map
 * (public/assets/maps/village.json): tile layers with collision, buildings,
 * villagers, signs and props (y-sorted), the player, and the camera (opening
 * reveal, follow, drag/zoom exploration) run by CameraDirector.
 */
export class VillageScene extends Phaser.Scene {
  private player!: Player;
  private playerTag!: NameTag;
  private playerBubble!: SpeechBubble;
  private playerTalkMs = 0;
  /** Bench seats, shared by the player and the villagers. */
  private seats!: SeatRegistry;
  /** The seat the player sits on, if any. */
  private seated: Seat | null = null;
  private animals: ReturnType<typeof createAnimals> | null = null;
  /** Edge-of-screen arrows to buildings that are off screen. */
  private indicators!: OffscreenIndicators;
  private keyboardInput!: KeyboardInput;
  private virtualInput!: VirtualInput;
  private interactions!: InteractionSystem;
  private cameraDirector!: CameraDirector;
  private mapData!: VillageMapData;
  private npcs: { id: NpcId; npc: Npc }[] = [];
  /** "!" over each named villager the player hasn't talked to yet. */
  private guideMarks: { id: NpcId; x: number; tag: NameTag; mark: TagMark }[] = [];
  /** "Show the way" trail and the glow on doors. */
  private wayfinder!: Wayfinder;
  private doorGlow!: DoorGlow;
  /** How much longer React shows the guide status chip (badges keep clear of it). */
  private guideChipMs = 0;
  /** Villagers walking the paths, fishing and playing (no dialogue). */
  private ambient: ReturnType<typeof createAmbientVillagers> | null = null;
  private animatedProps: Phaser.GameObjects.Sprite[] = [];
  /** Water tiles and their autotile mask, for the two-frame ripple animation. */
  private waterTiles: { tile: Phaser.Tilemaps.Tile; mask: number }[] = [];
  private waterFrame = 0;
  private waterElapsed = 0;
  private animating = true;
  /** True while React shows a panel (dialogue, menu...) that owns the keyboard. */
  private uiLocked = false;
  /** Walking in through a building door (cutscene): input is ignored. */
  private entering = false;
  /** Down on a banana peel: no control until the player is back up. */
  private slipping = false;
  private walkGrid!: WalkGrid;
  private leaves!: FallingLeaves;
  private dayCycle!: DayCycle;
  private dayEffects!: DayEffects;
  /** Removes the open doorway left by the walk-in cutscene (the game stays alive behind pages). */
  private entryCleanup: (() => void) | null = null;
  /** Touch devices only: caps the game at 30 fps if it can't hold ~45+ (see framePacing.ts). */
  private pacer: FramePacer | null = null;

  constructor() {
    super(SCENE_KEYS.village);
  }

  create(): void {
    this.npcs = [];
    this.guideMarks = [];
    this.guideChipMs = 0;
    this.animatedProps = [];
    this.waterTiles = [];
    this.uiLocked = false;
    this.entering = false;
    this.seated = null;
    this.playerTalkMs = 0;
    this.animating = true;
    this.pacer = (this.registry.get(REGISTRY_KEYS.display) as DisplayInfo | undefined)?.touch ? new FramePacer() : null;

    const json = this.cache.tilemap.get(MAP_ASSETS.village.key).data as TiledMapJson;
    const data = parseVillageMap(json);
    this.mapData = data;

    const layers = this.createTileLayers();
    const solids = this.physics.add.staticGroup();
    for (const r of solidRects(data)) solids.add(this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h));

    this.placeProps(data);
    const benches = data.props.filter((p) => p.type === 'bench');
    this.seats = new SeatRegistry(benchSeats(benches));
    const interactables = [...this.placeBuildings(data), ...this.placeNpcs(data), ...this.placeSignsAndDoors(data), ...this.placeBenches(benches)];
    // Lattice of walkable feet positions, for villagers and the dog walking around.
    const walkGrid = (this.walkGrid = buildWalkGrid(data.widthPx, data.heightPx, data.tileSize, collisionGrid(json), solidRects(data), { w: NPC_SOLID.w, h: NPC_SOLID.h }));
    // Villagers go in and come out of these by time of day: building doors and cottage doors.
    const entrances = [...data.buildings, ...data.interactables.filter((i) => i.kind === 'door')].map(({ x, y }) => ({ x, y }));
    this.ambient = createAmbientVillagers(this, walkGrid, { npcs: this.npcs, doors: data.buildings, seats: this.seats, entrances });
    this.animals = createAnimals(this, walkGrid, (p) => duckFits(json, data.tileSize, p));
    ensurePlayerSitTexture(this);

    this.physics.world.setBounds(0, 0, data.widthPx, data.heightPx);
    const returnPoint = this.registry.get(REGISTRY_KEYS.spawn) as ReturnPoint | null;
    const spawn = this.resolveSpawn(returnPoint);
    this.player = new Player(this, spawn.x, spawn.y);
    this.playerTag = new NameTag(this, PLAYER_NAME, true);
    this.playerBubble = new SpeechBubble(this);
    for (const layer of layers) this.physics.add.collider(this.player, layer);
    this.physics.add.collider(this.player, solids);

    this.keyboardInput = new KeyboardInput(this);
    this.virtualInput = new VirtualInput();
    this.interactions = new InteractionSystem(this, interactables);
    this.listenForUiEvents();

    const intro = this.registry.get(REGISTRY_KEYS.intro) === true;
    // Behind the tiles: if a gap ever opens between two tiles, it shows grass rather than sky.
    this.cameras.main.setBackgroundColor(PALETTE.grass);
    this.cameraDirector = new CameraDirector(this, this.player, {
      worldWidth: data.widthPx,
      worldHeight: data.heightPx,
      intro,
      reducedMotion: () => this.registry.get(REGISTRY_KEYS.reducedMotion) === true,
    });
    // Fireflies / stars on open water (all four neighbours water) / morning mist.
    const openWater = this.waterTiles.filter((w) => w.mask === 15).map(({ tile }) => ({ x: tile.pixelX + tile.width / 2, y: tile.pixelY + tile.height / 2 }));
    this.dayEffects = new DayEffects(this, openWater);

    this.leaves = new FallingLeaves(this);
    const { lights, panes } = this.collectLights(data);
    this.dayCycle = new DayCycle(this, {
      worldWidth: data.widthPx,
      worldHeight: data.heightPx,
      lights,
      panes,
      // Dev only: ?time=morning|afternoon|evening|night (before the #) fixes the phase.
      override: import.meta.env.DEV ? parseTimeOverride(window.location.search) : null,
      reducedMotion: () => this.registry.get(REGISTRY_KEYS.reducedMotion) === true,
    });
    this.indicators = new OffscreenIndicators(
      this,
      data.buildings.map(({ building, x, y }) => ({ building, name: BUILDINGS[building].name, x, y: y - BUILDING_SIZES[building].height / 2 })),
      (building) => this.teleportTo(this.resolveSpawn({ building })),
    );
    const doors = data.buildings.map(({ building, x, y }) => ({ building, x, y, width: BUILDING_ART[building].doorWidth, height: BUILDING_ART[building].doorHeight }));
    this.doorGlow = new DoorGlow(this, doors);
    this.wayfinder = new Wayfinder(
      this,
      walkGrid,
      doors.map((d) => ({ building: d.building, x: d.x, y: d.y, doorHeight: d.height, approach: { x: d.x, y: d.y + RETURN_OFFSET } })),
      (building, arrived) => {
        // React's status chip: up while guiding, and a few seconds after arriving.
        this.guideChipMs = building ? Number.POSITIVE_INFINITY : arrived ? WAYFINDING.arrivedNoticeMs : 0;
        EventBus.emit('guide-changed', { building, arrived });
      },
    );

    if (!intro && returnPoint) this.exitBuildingIfAtDoor(returnPoint.building, spawn);

    // Every texture is painted by now: share one atlas so the y-sorted world batches
    // into a few draw calls (phones flush on every texture change). Tilesets stay separate.
    packTexturesIntoAtlas(this, (key) => key.startsWith(TEXTURE_KEYS.villageTiles) || key === LIGHT_MAP_KEY);

    EventBus.emit('scene-ready', { sceneKey: SCENE_KEYS.village });
  }

  update(time: number, delta: number): void {
    const animate = this.registry.get(REGISTRY_KEYS.reducedMotion) !== true;
    // Read every frame (even when ignored) so keys pressed during the intro are consumed.
    const input = this.virtualInput.mergeInto(this.keyboardInput.read());
    const locked = this.uiLocked || !this.cameraDirector.allowsGameplay || this.entering || this.slipping;

    this.interactions.update({
      playerX: this.player.x,
      playerFeetY: this.player.feetY,
      facing: this.player.facing,
      interactPressed: input.interactPressed,
      // No prompts while sitting: walking off stands up.
      locked: locked || this.seated !== null,
      time,
      animate,
    });
    if (this.seated) {
      if (!locked && (input.left || input.right || input.up || input.down)) this.standUp();
    } else if (!this.player.frozen) this.player.move(locked ? NEUTRAL_INTENT : input, delta, !locked);
    for (const { npc } of this.npcs) npc.watch(this.player.x, this.player.feetY, delta);
    this.playerTag.place(this.player.x, this.player.feetY - PLAYER_TAG_HEIGHT + (this.seated ? PLAYER_SIT.fold : 0));
    this.updatePlayerBubble(delta);
    const standing = Math.hypot(this.player.body.velocity.x, this.player.body.velocity.y) < 1;
    const feet = { x: this.player.x, y: this.player.feetY };
    // Sitting on a bench counts as idle: villagers may come over for a chat.
    const phase = this.dayCycle.current;
    this.ambient?.update(delta, { phase, player: feet, idle: standing && !locked && (this.seated !== null || !this.interactions.hasFocus) });
    this.animals?.update(delta, feet, !standing, phase);
    this.cameraDirector.update(time, delta);
    this.indicators.update(this.cameras.main, this.cameraDirector.allowsGameplay && !this.entering && !this.slipping && !this.uiLocked, this.cameraDirector.uiScale, delta, animate, this.wayfinder.building, this.guideChipMs > 0 ? WAYFINDING.chipInset : 0);
    this.guideChipMs = Math.max(0, this.guideChipMs - delta);
    const guiding = this.cameraDirector.allowsGameplay && !this.entering;
    this.wayfinder.update(delta, feet, guiding, animate);
    this.doorGlow.update(delta, feet, this.wayfinder.building, guiding, animate);
    this.updateGuideMarks(time, animate);
    this.animateScenery(delta, animate);
    this.leaves.update(delta, this.cameras.main, animate);
    this.dayCycle.update(delta);
    this.dayEffects.update(delta, this.cameras.main, this.dayCycle.levels, animate);
    if (!locked && !this.seated && !this.player.frozen) this.checkForPeel();
    if (this.pacer && this.cameraDirector.allowsGameplay && this.pacer.feed(this.game.loop.rawDelta)) {
      capFrameRate(this.game, FRAME_PACING.capFps);
      this.pacer = null;
    }
  }

  // ---- map ---------------------------------------------------------------------

  private createTileLayers(): Phaser.Tilemaps.TilemapLayer[] {
    const map = this.make.tilemap({ key: MAP_ASSETS.village.key });
    // Extruded copy of the tileset: no 1 px seams between tiles at sub-pixel camera positions.
    const texture = extrudeTileset(this, TEXTURE_KEYS.villageTiles, map.tileWidth);
    const tileset = map.addTilesetImage('village', texture, map.tileWidth, map.tileHeight, EXTRUDE.margin, EXTRUDE.spacing);
    if (!tileset) throw new Error('Village map: tileset "village" not found');
    return TILE_LAYERS.map((name, i) => {
      const layer = map.createLayer(name, tileset, 0, 0);
      if (!layer) throw new Error(`Village map: layer "${name}" not found`);
      layer.setDepth(LAYER_DEPTHS[i]).setCollisionByProperty({ collides: true });
      if (name === 'ground') {
        layer.forEachTile((tile) => {
          const id = tile.index - tileset.firstgid;
          if (id >= TILE.water && id < TILE.water + 16) this.waterTiles.push({ tile, mask: id - TILE.water });
        });
      }
      return layer;
    });
  }

  private animateScenery(delta: number, animate: boolean): void {
    if (animate !== this.animating) {
      this.animating = animate;
      for (const sprite of this.animatedProps) {
        if (animate) sprite.anims.resume();
        else sprite.anims.pause();
      }
    }
    if (!animate) return;
    this.waterElapsed += delta;
    if (this.waterElapsed < WATER_FRAME_MS) return;
    this.waterElapsed = 0;
    this.waterFrame = 1 - this.waterFrame;
    const base = (this.waterFrame ? TILE.waterAlt : TILE.water) + 1; // tile.index is the gid (firstgid 1)
    for (const { tile, mask } of this.waterTiles) tile.index = base + mask;
  }

  /**
   * Light sources painted into the buildings and props (windows, lamp heads,
   * the forge fire) in world px, and the panes of lit glass to draw over the
   * windows, sorted with their building. Sprites stand on their bottom centre.
   */
  private collectLights(data: VillageMapData): { lights: WorldLight[]; panes: LitPane[] } {
    const lights: WorldLight[] = [];
    const panes: LitPane[] = [];
    const add = (texture: keyof typeof TEXTURE_LIGHTS, x: number, y: number) => {
      const sources = TEXTURE_LIGHTS[texture];
      if (!sources) return;
      const frame = this.textures.getFrame(texture, 0) ?? this.textures.getFrame(texture);
      const left = x - frame.width / 2;
      const top = y - frame.height;
      for (const l of sources) {
        const rect = { x: left + l.x, y: top + l.y, w: l.w, h: l.h };
        lights.push({ ...rect, radius: l.radius });
        if (!l.panes) continue;
        // Four panes around the window's cross bar.
        const half = Math.floor(rect.w / 2);
        const halfH = Math.floor(rect.h / 2);
        const depth = DEPTH.world + y + 0.1;
        for (const [px, pw] of [
          [rect.x, half],
          [rect.x + half + 1, rect.w - half - 1],
        ]) {
          for (const [py, ph] of [
            [rect.y, halfH],
            [rect.y + halfH + 1, rect.h - halfH - 1],
          ]) {
            if (pw > 0 && ph > 0) panes.push({ x: px, y: py, w: pw, h: ph, depth });
          }
        }
      }
    };
    for (const { building, x, y } of data.buildings) add(BUILDING_ART[building].texture, x, y);
    for (const prop of data.props) add(PROP_TEXTURES[prop.type], prop.x, prop.y);
    return { lights, panes };
  }

  /** Spawn point: the exact return point, else the building's door, else the map's spawn. */
  private resolveSpawn(point: ReturnPoint | null): Point {
    const { widthPx, heightPx, spawn, buildings } = this.mapData;
    if (point?.x !== undefined && point.y !== undefined && point.x > 0 && point.y > 0 && point.x < widthPx && point.y < heightPx) {
      return { x: point.x, y: point.y };
    }
    // No saved spot (a fresh visit): start in front of My Home.
    const door = buildings.find((b) => b.building === (point?.building ?? 'my-home'));
    return door ? { x: door.x, y: door.y + RETURN_OFFSET } : spawn;
  }

  /** Walking onto a banana peel: slip. */
  private checkForPeel(): void {
    const v = this.player.body.velocity;
    const speed = Math.hypot(v.x, v.y);
    if (speed < 25 || !this.ambient) return;
    const peel = this.ambient.peels.at({ x: this.player.x, y: this.player.feetY });
    if (peel) this.slip(peel, { x: v.x / speed, y: v.y / speed });
  }

  /** Slips, falls flat (no control meanwhile) and gets back up after a couple of seconds; see PlayerSlip. */
  private slip(peel: Peel, dir: Point): void {
    this.slipping = true;
    this.ambient?.peels.kick(peel, dir.x, dir.y);
    this.playerTag.setVisible(false);
    playSlip(this, this.player, {
      dir,
      canStand: (p) => isFree(this.walkGrid, p),
      reducedMotion: this.registry.get(REGISTRY_KEYS.reducedMotion) === true,
      onFall: () => this.playerSay('Whoa!'),
      onLand: () => {
        this.playerSay('Ouch...');
        this.ambient?.reactToSlip({ x: this.player.x, y: this.player.y });
      },
      done: () => {
        this.slipping = false;
        this.playerTag.setVisible(true);
      },
    });
  }

  /** Fast travel: place the player at the building's door and snap the camera there. */
  private teleportTo(point: Point): void {
    if (this.slipping || this.entering) return;
    this.player.placeAt(point.x, point.y);
    this.cameraDirector.snapToPlayer();
  }

  private listenForUiEvents(): void {
    const unsubscribers = [
      EventBus.on('ui-modal-changed', ({ open }) => {
        this.uiLocked = open;
      }),
      EventBus.on('ui-travel', ({ building }) => this.teleportTo(this.resolveSpawn({ building }))),
      EventBus.on('ui-village-resume', ({ spawn }) => this.resumeFromPage(spawn)),
      EventBus.on('ui-guide-to', ({ building }) => this.wayfinder.setTarget(building)),
      // Talked to a guide villager: their "!" has done its job.
      EventBus.on('interaction-triggered', ({ dialogue }) => {
        for (const g of this.guideMarks) if (dialogue === `npc-${g.id}`) g.mark.setVisible(false);
      }),
    ];
    const cleanup = () => {
      unsubscribers.forEach((off) => off());
      this.virtualInput.destroy();
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
  }

  // ---- placements --------------------------------------------------------------

  private placeProps(data: VillageMapData): void {
    for (const prop of data.props) {
      const texture = PROP_TEXTURES[prop.type];
      const frames = PROP_FRAMES[prop.type];
      const depth = DEPTH.world + prop.y;
      if (!frames) {
        this.add.image(prop.x, prop.y, texture).setOrigin(0.5, 1).setDepth(depth);
        continue;
      }
      const key = `${texture}-anim`;
      if (!this.anims.exists(key)) {
        this.anims.create({ key, frames: this.anims.generateFrameNumbers(texture, { start: 0, end: frames - 1 }), frameRate: 6, repeat: -1 });
      }
      const sprite = this.add.sprite(prop.x, prop.y, texture, 0).setOrigin(0.5, 1).setDepth(depth);
      sprite.play(key);
      this.animatedProps.push(sprite);
    }
  }

  /** Portfolio buildings: sprite, name board and a door interactable each. */
  private placeBuildings(data: VillageMapData): PlacedInteractable[] {
    return data.buildings.map(({ building, x, y }) => {
      const info = BUILDINGS[building];
      const art = BUILDING_ART[building];
      this.add.image(x, y, art.texture).setOrigin(0.5, 1).setDepth(DEPTH.world + y);

      // Name board on posts beside the front-left corner, clear of the door.
      const signKey = `sign-board-${building}`;
      paintTexture(this, signKey, signboardPainter(info.signLines));
      const boardWidth = this.textures.getFrame(signKey).width;
      const boardX = Math.round(x - art.width / 2 - boardWidth / 2 + 6);
      this.add.image(boardX, y + 4, signKey).setOrigin(0.5, 1).setDepth(DEPTH.world + y + 4);

      return {
        id: `building-${building}`,
        kind: 'building' as const,
        label: `Enter the ${info.name}`,
        dialogue: info.dialogue,
        x,
        y,
        range: INTERACTABLE_KINDS.building.range,
        promptX: x,
        promptY: y - art.doorHeight - 3,
        returnX: x,
        returnY: y + RETURN_OFFSET,
        // Walk in and open the main page directly; the dialogue stays as the fallback for unpublished pages.
        action: PAGES[info.pages[0]].available ? () => this.enterBuilding(building, x, y) : undefined,
      };
    });
  }

  /** Benches: an interactable each ("Sit on the bench"). */
  private placeBenches(benches: readonly Point[]): PlacedInteractable[] {
    const kind = INTERACTABLE_KINDS.bench;
    return benches.map((b, i) => ({
      id: `bench-${i}`,
      kind: 'bench' as const,
      label: 'Sit on the bench',
      x: b.x,
      y: b.y + 10,
      range: kind.range,
      promptX: b.x,
      promptY: b.y - kind.promptHeight,
      returnX: b.x,
      returnY: b.y + 14,
      action: () => this.sitOnBench(b),
    }));
  }

  /** Sits the player on the free half of the bench nearest to them (if any). */
  private sitOnBench(bench: Point): void {
    const seat = this.seats.seats
      .filter((s) => Math.abs(s.x - bench.x) <= 8 && s.feetY === bench.y + 1 && !this.seats.occupant(s.id))
      .sort((a, b) => Math.abs(a.x - this.player.x) - Math.abs(b.x - this.player.x))[0];
    if (!seat) return this.playerSay('No room here.');
    this.seats.take(seat.id, 'player');
    this.seated = seat;
    this.player.freeze();
    this.player.setPosition(seat.x, seat.feetY - PLAYER_FEET_ROW + PLAYER_FRAME.height / 2);
    this.player.setDepth(DEPTH.world + seat.feetY + 0.5);
    this.player.facing = 'down';
    this.player.play(PLAYER_SIT.anim, true);
    this.playerSay('Ahh, this is nice.');
  }

  private standUp(): void {
    const seat = this.seated;
    if (!seat) return;
    this.seats.release('player');
    this.seated = null;
    this.player.unfreeze(seat.front.x, seat.front.y);
  }

  private playerSay(text: string): void {
    this.playerBubble.say(text);
    this.playerTalkMs = 2200;
  }

  private updatePlayerBubble(delta: number): void {
    if (this.playerTalkMs > 0) {
      this.playerTalkMs -= delta;
      if (this.playerTalkMs <= 0) this.playerBubble.hide();
    }
    this.playerBubble.place(this.player.x, this.player.feetY - PLAYER_TAG_HEIGHT - 10);
  }

  /** Building entry: walk to the door, it opens, step in, then the page opens (instantly under reduced motion). */
  private enterBuilding(building: BuildingId, x: number, y: number): void {
    if (this.entering) return;
    this.wayfinder.setTarget(null);
    const open = () => EventBus.emit('building-entered', { building, x, y: y + RETURN_OFFSET });
    if (this.registry.get(REGISTRY_KEYS.reducedMotion) === true) return open();
    this.entering = true;
    this.entryCleanup = playBuildingEntry(this, this.player, doorRect(building, x, y), open, () => this.playerTag.setVisible(false));
  }

  /**
   * Back from a content page: the game was paused, not rebuilt. Undo the walk-in
   * (the player went through a door and faded out), put the player at the return
   * point and walk out of the door when it is a building's, like a fresh load.
   */
  private resumeFromPage(point: ReturnPoint | null): void {
    this.keyboardInput.reset();
    // Mid-slip (the menu was used while lying down): let the slip finish where it is.
    if (this.slipping) return;
    this.entryCleanup?.();
    this.entryCleanup = null;
    this.tweens.killTweensOf(this.player);
    if (this.seated) {
      this.seats.release('player');
      this.seated = null;
    }
    this.entering = false;
    this.wayfinder.setTarget(null);
    const spawn = this.resolveSpawn(point);
    this.player.unfreeze(spawn.x, spawn.y);
    this.player.playIdle('down');
    this.playerTag.setVisible(true);
    this.cameraDirector.snapToPlayer();
    if (point && this.registry.get(REGISTRY_KEYS.reducedMotion) !== true) this.exitBuildingIfAtDoor(point.building, spawn);
  }

  /**
   * Back from a building's page (the player reappears in front of its door):
   * walk out of the open door instead of just standing there. Skipped under
   * reduced motion and when the spawn isn't that building's door.
   */
  private exitBuildingIfAtDoor(building: BuildingId, spawn: Point): void {
    if (this.registry.get(REGISTRY_KEYS.reducedMotion) === true) return;
    const door = this.mapData.buildings.find((b) => b.building === building);
    if (!door || Math.abs(spawn.x - door.x) > 1 || Math.abs(spawn.y - (door.y + RETURN_OFFSET)) > 1) return;
    this.entering = true;
    this.playerTag.setVisible(false);
    playBuildingExit(this, this.player, doorRect(building, door.x, door.y), spawn, () => {
      this.entering = false;
      this.playerTag.setVisible(true);
    });
  }

  /** Villagers: sprite plus a talk interactable each. */
  private placeNpcs(data: VillageMapData): PlacedInteractable[] {
    paintTexture(this, GUIDE_MARK_KEY, guideMarkPainter());
    return data.npcs.map(({ npc, x, y, facing }, index) => {
      const { texture, role } = NPC_ART[npc];
      this.npcs.push({ id: npc, npc: new Npc(this, x, y, texture, facing, index, { texture: role.texture, prop: ROLE_PROPS[role.prop] }) });
      const tag = new NameTag(this, NPCS[npc].name);
      tag.place(x, y - VILLAGER_TAG_HEIGHT);
      this.guideMarks.push({ id: npc, x, tag, mark: new TagMark(this, GUIDE_MARK_KEY) });
      const kind = INTERACTABLE_KINDS.npc;
      return {
        id: `npc-${npc}`,
        kind: 'npc' as const,
        label: `Talk to the ${NPCS[npc].name}`,
        dialogue: `npc-${npc}` as const,
        x,
        y,
        range: kind.range,
        promptX: x,
        promptY: y - kind.promptHeight,
        returnX: x,
        returnY: y + RETURN_OFFSET + 2,
        portrait: { texture, frame: 0 },
      };
    });
  }

  /** Keeps each "!" right above its villager's name tag, bobbing gently (still under reduced motion). */
  private updateGuideMarks(time: number, animate: boolean): void {
    this.guideMarks.forEach((g, i) => {
      const bob = animate ? Math.sin(time * 0.004 + i * 1.3) * 1.5 : 0;
      g.mark.place(g.x, g.tag.baseTop, bob);
    });
  }

  /** Signposts and cottage doors. */
  private placeSignsAndDoors(data: VillageMapData): PlacedInteractable[] {
    return data.interactables.map((item) => {
      if (item.kind === 'sign') {
        this.add.image(item.x, item.y, TEXTURE_KEYS.signpost).setOrigin(0.5, 1).setDepth(DEPTH.world + item.y);
      }
      const kind = INTERACTABLE_KINDS[item.kind];
      const promptHeight = item.kind === 'sign' ? SIGNPOST_SIZE.height + 4 : kind.promptHeight;
      return {
        id: item.id,
        kind: item.kind,
        label: item.label,
        dialogue: item.dialogue,
        x: item.x,
        y: item.y,
        range: kind.range,
        promptX: item.x,
        promptY: item.y - promptHeight,
        returnX: item.x,
        returnY: item.y + RETURN_OFFSET,
      };
    });
  }
}
