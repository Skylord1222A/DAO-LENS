export type VoteRecommendation = 'FOR' | 'AGAINST' | 'ABSTAIN';

export type DaoId = 'uniswap' | 'arbitrum' | 'optimism';

export interface DaoCommunity {
  id: DaoId;
  name: string;
  ticker: string;
  votingPower: string;
  quorumProgress: string;
  activeProposals: number;
  treasury: string;
}

export interface GovernanceProposal {
  id: string;
  daoId: DaoId;
  daoName: string;
  title: string;
  summary: string;
  deadline: string;
  quorumPercent: number;
  forPercent: number;
  againstPercent: number;
  voteStatus: string;
  userVote?: VoteRecommendation | null;
  recommendation: VoteRecommendation;
}

export interface HudCardBrief {
  headline: string;
  summary: string;
  sentiment: string;
}

export interface HudActionItem {
  id: string;
  title: string; // max 60 chars
  deadline: string;
  dao: string;
  completed: boolean;
}

export interface HudCardWatch {
  proposal_id?: string;
  active_proposal: string;
  deadline: string;
  vote_status: string;
  recommendation: VoteRecommendation;
}

export interface G2HudData {
  card_1_brief: HudCardBrief;
  card_2_actions: HudActionItem[];
  card_3_watch: HudCardWatch;
  updatedAt: string;
  sourceLabel: string;
}

export interface TelegramMessage {
  id: string;
  sender: string;
  handle: string;
  role: 'delegate' | 'bot' | 'user';
  daoId?: DaoId | 'all';
  text: string;
  timestamp: string;
  command?: string;
}

export interface AppStateResponse {
  communities: DaoCommunity[];
  proposals: GovernanceProposal[];
  telegramFeed: TelegramMessage[];
  hud: G2HudData;
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function formatCard1Text(card: HudCardBrief): string {
  return [
    '01 / DAO BRIEF',
    card.headline,
    card.summary,
    `SENTIMENT: ${card.sentiment}`,
  ].join('\n');
}

export function formatCard2Text(actions: HudActionItem[]): string {
  const lines = actions.map(
    (item) => `${item.completed ? '[x]' : '[ ]'} ${item.title} (${item.deadline})`
  );
  return ['02 / MY ACTIONS', ...(lines.length > 0 ? lines : ['No pending actions'])].join('\n');
}

export function formatCard3Text(card: HudCardWatch): string {
  return [
    '03 / GOVERNANCE WATCH',
    `PROPOSAL: ${card.active_proposal}`,
    `DEADLINE: ${card.deadline}`,
    `STATUS: ${card.vote_status}`,
    `REC: ${card.recommendation}`,
  ].join('\n');
}
