/** Length of a name a person types, online and Pass-and-Play. Bot names come from each game and may be longer. */
export const PLAYER_NAME_MIN = 3;
export const PLAYER_NAME_MAX = 10;
export const PLAYER_NAME_HINT = `${PLAYER_NAME_MIN}–${PLAYER_NAME_MAX} karakter`;
export const PLAYER_NAME_ERROR = `Nama harus ${PLAYER_NAME_HINT}.`;

export function isPlayerName(name: string) {
  const length = name.trim().replace(/\s+/g, " ").length;
  return length >= PLAYER_NAME_MIN && length <= PLAYER_NAME_MAX;
}
