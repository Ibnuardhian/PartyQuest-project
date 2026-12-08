import { GameCardHeading, GameCardSection, GameLinkButton } from "@/components/ui/game-ui";

/** Setup-card section that turns the current device (laptop, smart TV browser) into the room's shared screen. */
export function TvDeviceSection({ href, description }: { href: string; description: string }) {
  return <GameCardSection divided>
    <GameCardHeading kicker="LAYAR TV · OPSIONAL" description={description} />
    <GameLinkButton wide href={href} icon={<TvIcon />}>Jadikan device ini TV</GameLinkButton>
  </GameCardSection>;
}

function TvIcon() {
  return <svg className="gx-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="12.5" rx="2" /><path d="M8 20.5h8M12 17v3.5" /></svg>;
}
