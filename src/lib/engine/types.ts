export type Side = 'A' | 'B';
export const other = (s: Side): Side => (s === 'A' ? 'B' : 'A');

export type BallKind = 'run' | 'wd' | 'nb' | 'bye' | 'lb' | 'pen';
export type WicketType =
  | 'Bowled'
  | 'Caught'
  | 'Caught (1T1H)'
  | 'Caught behind'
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
  /** Bicchu: one common player listed in BOTH squads. He bats for whoever bats and fields for whoever fields. */
  bicchu?: string | undefined;
  captains: Partial<Record<Side, string>>;
  keepers: Partial<Record<Side, string>>;
  /** Limited overs: overs per innings. Test: total overs shared by the whole match. */
  overs: number;
  /** 'solo' = no teams: every player bats alone in turn (squads.A = batting order, squads.B = same names so everyone can bowl). 'test' = up to 4 innings, declare allowed, one shared overs pool. Missing = limited overs. */
  format?: 'limited' | 'test' | 'solo' | undefined;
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
  venueGeo?: { lat: number; lng: number } | undefined;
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
  | { t: 'end'; inn: number }
  | { t: 'declare'; inn: number };

export interface MatchRecord {
  cfg: MatchConfig;
  events: Ev[];
}

export const isTest = (cfg: MatchConfig) => cfg.format === 'test';
export const isSolo = (cfg: MatchConfig) => cfg.format === 'solo';
export const formatLabel = (cfg: MatchConfig) => (isTest(cfg) ? `Test · ${cfg.overs} overs total` : isSolo(cfg) ? `Solo · ${cfg.overs} ov each` : `${cfg.overs} overs`);
/** Title for cards and exports: "A vs B", or the player names for a solo match. */
export const matchTitle = (cfg: MatchConfig) => (isSolo(cfg) ? `Solo: ${cfg.squads.A.join(', ')}` : `${cfg.teamA} vs ${cfg.teamB}`);
export const sideName = (cfg: MatchConfig, side: Side) => (side === 'A' ? cfg.teamA : cfg.teamB);
export const sideOf = (cfg: MatchConfig, name: string): Side | null =>
  name === cfg.bicchu || isSolo(cfg) ? null : cfg.squads.A.includes(name) ? 'A' : cfg.squads.B.includes(name) ? 'B' : null;
