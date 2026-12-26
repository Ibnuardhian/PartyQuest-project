import { Fragment, type ReactNode } from "react";
import { nameParts } from "./screen";

/** A player's name, bold and in their seat's colour. The text is unchanged, so it reads the same aloud. */
export function PlayerName({ seat, name }: { seat: number; name: string }) {
  return <span className="ec-name" data-seat={(seat % 10) + 1}>{name}</span>;
}

/** A sentence built from player ids, each rendered by `name`. One element, so a flex parent cannot pull it apart. */
export function withNames(build: (nameOf: (id: string) => string) => string, name: (id: string) => ReactNode): ReactNode {
  return <span>{nameParts(build).map((part, index) => <Fragment key={index}>{index % 2 ? name(part) : part}</Fragment>)}</span>;
}
