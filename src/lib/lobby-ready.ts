/** The host has no ready button and counts as ready: pressing "Mulai" is their answer. */
export const countsAsReady = (member: { user_id: string; is_ready: boolean }, hostUserId: string) => member.is_ready || member.user_id === hostUserId;
