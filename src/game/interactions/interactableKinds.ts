import type { InteractableKind } from './types';

export interface InteractableKindConfig {
  /** Max distance (px) between the player's feet and the interaction point. */
  range: number;
  /** Height (px) above the interaction point where the prompt icon floats. */
  promptHeight: number;
}

export const INTERACTABLE_KINDS: Record<InteractableKind, InteractableKindConfig> = {
  sign: { range: 20, promptHeight: 26 },
  door: { range: 20, promptHeight: 24 },
  building: { range: 20, promptHeight: 24 },
  npc: { range: 22, promptHeight: 40 },
  bench: { range: 18, promptHeight: 20 },
};
