/**
 * The opening darkness + reveal plays once per page load: the first time the
 * village is shown. Coming back from a building page drops the visitor straight
 * into the game. (Module state, so a reload plays it again.)
 */
let played = false;

export const shouldPlayIntro = (): boolean => !played;

export function markIntroPlayed(): void {
  played = true;
}
