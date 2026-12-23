interface Player { id: string; name: string; alive: boolean }
interface Vote { voterId: string; targetId: string | null; weight: number }

export interface VoteLeaderboardRow {
  id: string;
  name: string;
  votes: number;
  voters: { id: string; name: string; weight: number }[];
}

export function buildVoteLeaderboard(players: Player[], votes: Vote[], nameOf: (id: string | null | undefined) => string) {
  const rows: VoteLeaderboardRow[] = players.map((player) => ({ id: player.id, name: player.name, votes: 0, voters: [] }));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const abstentions: VoteLeaderboardRow["voters"] = [];

  for (const vote of votes) {
    const voter = { id: vote.voterId, name: nameOf(vote.voterId), weight: vote.weight };
    if (!vote.targetId) {
      abstentions.push(voter);
      continue;
    }
    const target = byId.get(vote.targetId);
    if (!target) continue;
    target.votes += vote.weight;
    target.voters.push(voter);
  }

  return {
    rows: rows.filter((row) => row.votes > 0 || players.find((player) => player.id === row.id)?.alive)
      .sort((left, right) => right.votes - left.votes || players.findIndex((player) => player.id === left.id) - players.findIndex((player) => player.id === right.id)),
    abstentions,
  };
}

export function VoteLeaderboard({ players, votes, nameOf, className = "", limit, showAbstentions = true }: {
  players: Player[];
  votes: Vote[];
  nameOf: (id: string | null | undefined) => string;
  className?: string;
  limit?: number;
  showAbstentions?: boolean;
}) {
  const { rows: allRows, abstentions } = buildVoteLeaderboard(players, votes, nameOf);
  const rows = limit === undefined ? allRows : allRows.slice(0, limit);
  return <ol className={`ww-leaderboard${className ? ` ${className}` : ""}`} aria-label="Peringkat hasil voting">
    {rows.map((row, index) => <li className="ww-leader-row" key={row.id}>
      <div className="ww-leader-heading"><span className="ww-leader-rank">{index + 1}</span><strong>{row.name}</strong><b>{row.votes} suara</b></div>
      <p>{row.voters.length ? <>Dipilih oleh: {row.voters.map((voter, voterIndex) => <span key={voter.id}>{voterIndex > 0 ? ", " : ""}{voter.name}{voter.weight > 1 ? ` ×${voter.weight}` : ""}</span>)}</> : "Belum ada pemilih"}</p>
    </li>)}
    {showAbstentions && abstentions.length > 0 && <li className="ww-leader-row is-abstain">
      <div className="ww-leader-heading"><span className="ww-leader-rank">—</span><strong>Tidak memilih</strong><b>{abstentions.reduce((sum, voter) => sum + voter.weight, 0)} suara</b></div>
      <p>Memilih abstain: {abstentions.map((voter, index) => <span key={voter.id}>{index > 0 ? ", " : ""}{voter.name}{voter.weight > 1 ? ` ×${voter.weight}` : ""}</span>)}</p>
    </li>}
  </ol>;
}
