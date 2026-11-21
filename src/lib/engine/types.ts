export type Side = 'A' | 'B';
export const other = (s: Side): Side => (s === 'A' ? 'B' : 'A');

export type BallKind = 'run' | 'wd' | 'nb' | 'bye' | 'lb' | 'pen';
export type WicketType =
  | 'Bowled'
  | 'Caught'
  | 'Caught (1T1H)'
  | 'Run out'
  | 'Stumped'
  | 'LBW'
  | 'Hit wicket';

export interface Wicket {
  type: WicketType;
  out: string;
  fielder?: string | undefined;
}

export interface Rules {
  /** Last batsman keeps batting alone (no partner, no strike change). */
  lastManStands: boolean;
  /** A one-handed catch after one bounce is a valid dismissal. */
  oneTipOneHand: boolean;
  /** Max overs per bowler. 0 = no limit (everyone bowls). */
  bowlerLimit: number;
}

export interface SuperOverCfg {
  first: Side;
  trio: Record<Side, string[]>;
  /** The bowler of side X bowls to the other side's batsmen. */
  bowler: Record<Side, string>;
}

export interface MatchConfig {
  id: string;
  createdAt: number;
  teamA: string;
  teamB: string;
  squads: Record<Side, string[]>;
  captains: Partial<Record<Side, string>>;
  keepers: Partial<Record<Side, string>>;
  overs: number;
  rules: Rules;
  wideRuns: number;
  noBallRuns: number;
  tossWinner: Side;
  tossChoice: 'bat' | 'bowl';
  battingFirst: Side;
  potmMode: 'auto' | 'manual';
  potmManual?: string | undefined;
  tournamentId?: string | undefined;
  fixtureId?: string | undefined;
  venue?: string | undefined;
  status: 'live' | 'completed';
  edited?: boolean | undefined;
  noResult?: boolean | undefined;
  completedAt?: number | undefined;
  superOvers: SuperOverCfg[];
}

export interface BallEv {
  t: 'ball';
  inn: number;
  kind: BallKind;
  /** run/nb: runs off the bat. wd/bye/lb/pen: additional runs. */
  runs: number;
  wicket?: Wicket | undefined;
  angle?: number | undefined;
  dist?: number | undefined;
}

export type Ev =
  | { t: 'start'; inn: number; striker: string; nonStriker: string | null; bowler: string }
  | BallEv
  | { t: 'newBatter'; inn: number; name: string }
  | { t: 'newBowler'; inn: number; name: string }
  | { t: 'swap'; inn: number }
  | { t: 'retire'; inn: number; batter: string; kind: 'hurt' | 'out' }
  | { t: 'setOvers'; inn: number; overs: number }
  | { t: 'squad'; inn: number; side: Side; name: string; op: 'add' | 'remove' }
  | { t: 'end'; inn: number };

export interface MatchRecord {
  cfg: MatchConfig;
  events: Ev[];
}

export const sideName = (cfg: MatchConfig, side: Side) => (side === 'A' ? cfg.teamA : cfg.teamB);
export const sideOf = (cfg: MatchConfig, name: string): Side | null =>
  cfg.squads.A.includes(name) ? 'A' : cfg.squads.B.includes(name) ? 'B' : null;
