/**
 * Camera / presentation state shared by the game and React (framework-free).
 *
 *   intro      darkness with a small lit circle around the player; waits for "enter"
 *   revealing  circle grows past the screen edges while the camera zooms out
 *   gameplay   camera follows the player; player input enabled
 *   panned     visitor dragged the camera away; follow paused ("Focus on player" shown)
 *   focusing   camera gliding back to the player; follow resumes when it arrives
 *
 * Player input is enabled in every state except intro and revealing.
 */
export type CameraMode = 'intro' | 'revealing' | 'gameplay' | 'panned' | 'focusing';

export const isGameplayMode = (mode: CameraMode) => mode !== 'intro' && mode !== 'revealing';

/** Where the intro circle is on screen, in canvas pixels, so React can place its text around it. */
export interface IntroAnchor {
  x: number;
  y: number;
  radius: number;
  /** Canvas height, to choose whether text fits below the circle. */
  viewHeight: number;
}
