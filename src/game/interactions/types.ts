import type { DialogueId } from '@/data/dialogues';

/**
 * Interaction model shared by the game and the React UI.
 *   sign     - wooden signpost
 *   door     - generic cottage door
 *   building - portfolio building entrance
 *   npc      - villager
 *   bench    - sit down (runs an action in the game, no dialogue)
 */
export type InteractableKind = 'sign' | 'door' | 'building' | 'npc' | 'bench';

/** Sent to React when the interactable in range changes (null = none in range). */
export interface InteractionFocus {
  id: string;
  kind: InteractableKind;
  label: string;
}

/** Sent to React when the player interacts. */
export interface InteractionTriggered {
  id: string;
  kind: InteractableKind;
  dialogue: DialogueId;
  /** Data URL of the villager's sprite for the dialogue portrait, if any. */
  portrait: string | null;
  /** Where the village puts the player back (feet) after visiting a page from here. */
  x: number;
  y: number;
}
