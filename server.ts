import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  DaoCommunity,
  DaoId,
  formatCard1Text,
  formatCard2Text,
  formatCard3Text,
  G2HudData,
  GovernanceProposal,
  HudActionItem,
  HudCardBrief,
  HudCardWatch,
  TelegramMessage,
  utf8ByteLength,
  VoteRecommendation,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_FLASH = 'gemini-4-hydrogen';
const HUD_CARD_MAX_BYTES = 890; // Strictly under 900 bytes per G2 firmware spec

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function truncateUtf8(input: string, maxBytes: number): string {
  if (utf8ByteLength(input) <= maxBytes) return input;
  let result = '';
  for (const ch of input) {
    const next = result + ch;
    if (utf8ByteLength(next + '...') > maxBytes) {
      return result.trimEnd() + '...';
    }
    result = next;
  }
  return result;
}

function enforceHudByteLimits(
  brief: HudCardBrief,
  actions: HudActionItem[],
  watch: HudCardWatch
): { card_1_brief: HudCardBrief; card_2_actions: HudActionItem[]; card_3_watch: HudCardWatch } {
  // Card 1: Keep headline + 2-line summary + sentiment strictly < 900 bytes
  const safeBrief: HudCardBrief = {
    headline: brief.headline.replace(/\s+/g, ' ').trim().slice(0, 72),
    summary: brief.summary.replace(/\r/g, '').trim(),
    sentiment: brief.sentiment.replace(/\s+/g, ' ').trim().slice(0, 48),
  };

  while (utf8ByteLength(formatCard1Text(safeBrief)) > HUD_CARD_MAX_BYTES && safeBrief.summary.length > 20) {
    safeBrief.summary = truncateUtf8(safeBrief.summary, Math.max(20, utf8ByteLength(safeBrief.summary) - 40));
  }

  // Card 2: Each task max 60 chars, total card < 900 bytes
  const safeActions: HudActionItem[] = actions.slice(0, 6).map((item, idx) => ({
    id: item.id || `act-${Date.now()}-${idx}`,
    title: item.title.replace(/\s+/g, ' ').trim().slice(0, 60),
    deadline: item.deadline.replace(/\s+/g, ' ').trim().slice(0, 24),
    dao: item.dao.replace(/\s+/g, ' ').trim().slice(0, 20),
    completed: Boolean(item.completed),
  }));

  while (utf8ByteLength(formatCard2Text(safeActions)) > HUD_CARD_MAX_BYTES && safeActions.length > 1) {
    safeActions.pop();
  }

  // Card 3: Governance watch strictly < 900 bytes
  const validRecs: VoteRecommendation[] = ['FOR', 'AGAINST', 'ABSTAIN'];
  const rec = validRecs.includes(watch.recommendation) ? watch.recommendation : 'ABSTAIN';

  const safeWatch: HudCardWatch = {
    proposal_id: watch.proposal_id,
    active_proposal: watch.active_proposal.replace(/\s+/g, ' ').trim().slice(0, 120),
    deadline: watch.deadline.replace(/\s+/g, ' ').trim().slice(0, 40),
    vote_status: watch.vote_status.replace(/\s+/g, ' ').trim().slice(0, 80),
    recommendation: rec,
  };

  while (utf8ByteLength(formatCard3Text(safeWatch)) > HUD_CARD_MAX_BYTES && safeWatch.active_proposal.length > 24) {
    safeWatch.active_proposal = truncateUtf8(
      safeWatch.active_proposal,
      Math.max(24, utf8ByteLength(safeWatch.active_proposal) - 24)
    );
  }

  return {
    card_1_brief: safeBrief,
    card_2_actions: safeActions,
    card_3_watch: safeWatch,
  };
}

// Pre-loaded realistic Web3 governance state
const communities: DaoCommunity[] = [
  {
    id: 'uniswap',
    name: 'Uniswap',
    ticker: 'UNI',
    votingPower: '142,500 UNI',
    quorumProgress: '41.2M / 40M UNI',
    activeProposals: 2,
    treasury: '$4.18B',
  },
  {
    id: 'arbitrum',
    name: 'Arbitrum',
    ticker: 'ARB',
    votingPower: '285,000 ARB',
    quorumProgress: '118M / 155M ARB',
    activeProposals: 2,
    treasury: '$2.64B',
  },
  {
    id: 'optimism',
    name: 'Optimism',
    ticker: 'OP',
    votingPower: '96,400 OP',
    quorumProgress: '34.8M / 30M OP',
    activeProposals: 1,
    treasury: '$1.92B',
  },
];

let proposals: GovernanceProposal[] = [
  {
    id: 'UNI-64',
    daoId: 'uniswap',
    daoName: 'Uniswap',
    title: 'Activate v4 Hook Fee Switch & Delegate Treasury Yield',
    summary:
      'Enables protocol fee capture on select v4 pools and routes 15% of captured fees to an audited staking reward contract.',
    deadline: 'Nov 30, 18:00 UTC',
    quorumPercent: 103,
    forPercent: 78,
    againstPercent: 14,
    voteStatus: '78% FOR · Quorum Met',
    userVote: null,
    recommendation: 'FOR',
  },
  {
    id: 'ARB-142',
    daoId: 'arbitrum',
    daoName: 'Arbitrum',
    title: 'STIP Bridge Extension: 24M ARB Stylus Builder Grants',
    summary:
      'Allocates 24M ARB over 6 months to Rust and C++ Stylus teams building high-throughput DeFi primitives on Arbitrum One.',
    deadline: 'Dec 02, 23:59 UTC',
    quorumPercent: 76,
    forPercent: 64,
    againstPercent: 27,
    voteStatus: '64% FOR · 76% Quorum',
    userVote: null,
    recommendation: 'FOR',
  },
  {
    id: 'OP-218',
    daoId: 'optimism',
    daoName: 'Optimism',
    title: 'Superchain Interop Upgrade & Fault Proof Sequencer Bond',
    summary:
      'Standardizes cross-chain message verification across OP Mainnet and Base while raising challenger bond requirements.',
    deadline: 'Dec 05, 14:00 UTC',
    quorumPercent: 116,
    forPercent: 91,
    againstPercent: 4,
    voteStatus: '91% FOR · Quorum Met',
    userVote: null,
    recommendation: 'FOR',
  },
];

let telegramFeed: TelegramMessage[] = [
  {
    id: 'tg-1',
    sender: 'Elena Vance (UNI Delegate)',
    handle: '@evance_eth',
    role: 'delegate',
    daoId: 'uniswap',
    text: 'UNI-64 legal review confirmed the fee switch module isolates v4 hook pools cleanly. Quorum just crossed 41.2M UNI.',
    timestamp: '01:42 UTC',
  },
  {
    id: 'tg-2',
    sender: 'Marcus K. (ARB Council)',
    handle: '@mk_arbitrum',
    role: 'delegate',
    daoId: 'arbitrum',
    text: 'ARB-142 needs 37M more ARB to hit quorum before Dec 2. Delegates are debating slashing clawbacks for inactive grantees.',
    timestamp: '01:49 UTC',
  },
  {
    id: 'tg-3',
    sender: 'DAO Lens Bot',
    handle: '@daolens_bot',
    role: 'bot',
    daoId: 'optimism',
    text: 'OP-218 Superchain Interop passed quorum (116%). On-chain execution queued unless objections are logged by Dec 5.',
    timestamp: '01:55 UTC',
  },
];

let hudState: G2HudData = {
  ...enforceHudByteLimits(
    {
      headline: 'UNI-64 Fee Switch crosses quorum at 78% FOR',
      summary:
        'v4 hook fee routing cleared legal review.\nARB-142 Stylus grants trail quorum by 24%.',
      sentiment: 'Constructive Consensus',
    },
    [
      {
        id: 'act-1',
        title: 'Review UNI-64 v4 hook fee audit summary',
        deadline: 'Nov 30',
        dao: 'Uniswap',
        completed: false,
      },
      {
        id: 'act-2',
        title: 'Prepare ARB-142 clawback feedback note',
        deadline: 'Dec 01',
        dao: 'Arbitrum',
        completed: false,
      },
      {
        id: 'act-3',
        title: 'Verify OP-218 challenger bond parameters',
        deadline: 'Dec 04',
        dao: 'Optimism',
        completed: true,
      },
    ],
    {
      proposal_id: 'UNI-64',
      active_proposal: 'UNI-64: Activate v4 Hook Fee Switch',
      deadline: 'Nov 30, 18:00 UTC',
      vote_status: '78% FOR · Quorum Met',
      recommendation: 'FOR',
    }
  ),
  updatedAt: new Date().toISOString(),
  sourceLabel: 'Synced with Uniswap, Arbitrum & Optimism',
};

function nowUtcLabel(): string {
  const d = new Date();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} UTC`;
}

function extractReadableError(err: unknown): { message: string; status: number } {
  const raw = err instanceof Error ? err.message : 'Unexpected server error.';
  if (raw.includes('GEMINI_API_KEY')) {
    return { message: raw, status: 503 };
  }
  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (parsed?.error?.message) {
      const code = typeof parsed.error.code === 'number' ? parsed.error.code : 500;
      return { message: parsed.error.message, status: code };
    }
  } catch {
    // Non-JSON error message; return as-is
  }
  return { message: raw, status: 500 };
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : '';
  return (
    raw.includes('503') ||
    raw.includes('429') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('RESOURCE_EXHAUSTED')
  );
}

async function runGeminiAnalysis(
  query: string,
  daoFilter: DaoId | 'all',
  extraContext?: string
): Promise<{ hud: G2HudData; companionAnswer: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured. Set it in Settings > Secrets to run Gemini analysis.');
  }

  const scopedProposals =
    daoFilter === 'all' ? proposals : proposals.filter((p) => p.daoId === daoFilter);
  const scopedFeed =
    daoFilter === 'all'
      ? telegramFeed.slice(-8)
      : telegramFeed.filter((m) => m.daoId === daoFilter || m.daoId === 'all').slice(-8);

  const systemInstruction = [
    'You are DAO Lens, an expert Web3 governance analyst preparing ultra-concise telemetry for Even Realities G2 smart glasses.',
    'Every HUD card has a strict 900-byte firmware limit.',
    'Follow these exact constraints:',
    '- card_1_brief.headline: max 68 chars, crisp summary headline.',
    '- card_1_brief.summary: max 2 short lines separated by \\n, total under 160 chars.',
    '- card_1_brief.sentiment: 2-3 words (e.g. "Bullish Consensus", "Split Debate", "High Urgency").',
    '- card_2_actions: 2 to 4 concrete personal delegate tasks. Each title MUST be <= 60 characters. Include realistic short deadlines like "Nov 30" or "Dec 02".',
    '- card_3_watch: pick the most relevant proposal from context (or query), concise title <= 64 chars, deadline, vote_status, and recommendation strictly FOR, AGAINST, or ABSTAIN.',
    '- companion_answer: 2-3 clear sentences for the phone dashboard explaining the governance rationale.',
  ].join('\n');

  const promptPayload = [
    `Active DAO Filter: ${daoFilter}`,
    `User Query / Discussion Input: ${query}`,
    extraContext ? `Additional Context: ${extraContext}` : '',
    `Active Proposals:\n${JSON.stringify(scopedProposals, null, 2)}`,
    `Recent Telegram Governance Feed:\n${scopedFeed.map((m) => `[${m.timestamp}] ${m.sender}: ${m.text}`).join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  let response;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      response = await ai.models.generateContent({
        model: MODEL_FLASH,
        contents: promptPayload,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              card_1_brief: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  sentiment: { type: Type.STRING },
                },
                required: ['headline', 'summary', 'sentiment'],
              },
              card_2_actions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    dao: { type: Type.STRING },
                  },
                  required: ['title', 'deadline', 'dao'],
                },
              },
              card_3_watch: {
                type: Type.OBJECT,
                properties: {
                  proposal_id: { type: Type.STRING },
                  active_proposal: { type: Type.STRING },
                  deadline: { type: Type.STRING },
                  vote_status: { type: Type.STRING },
                  recommendation: { type: Type.STRING },
                },
                required: ['active_proposal', 'deadline', 'vote_status', 'recommendation'],
              },
              companion_answer: { type: Type.STRING },
            },
            required: ['card_1_brief', 'card_2_actions', 'card_3_watch', 'companion_answer'],
          },
        },
      });
      break;
    } catch (err) {
      if (attempt < maxAttempts && isTransientError(err)) {
        await new Promise((r) => setTimeout(r, 600 * attempt));
        continue;
      }
      throw err;
    }
  }

  if (!response) {
    throw new Error('Gemini did not return a response.');
  }

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  const parsed = JSON.parse(rawText) as {
    card_1_brief: HudCardBrief;
    card_2_actions: Array<{ title: string; deadline: string; dao: string }>;
    card_3_watch: HudCardWatch;
    companion_answer: string;
  };

  const normalizedRec = String(parsed.card_3_watch.recommendation || 'ABSTAIN').toUpperCase();
  const safeRec: VoteRecommendation =
    normalizedRec === 'FOR' || normalizedRec === 'AGAINST' || normalizedRec === 'ABSTAIN'
      ? normalizedRec
      : 'ABSTAIN';

  const mappedActions: HudActionItem[] = (parsed.card_2_actions || []).map((a, idx) => ({
    id: `act-${Date.now()}-${idx}`,
    title: String(a.title || 'Review governance thread').slice(0, 60),
    deadline: String(a.deadline || 'Soon'),
    dao: String(a.dao || 'DAO'),
    completed: false,
  }));

  const enforced = enforceHudByteLimits(
    parsed.card_1_brief,
    mappedActions,
    {
      ...parsed.card_3_watch,
      recommendation: safeRec,
    }
  );

  hudState = {
    ...enforced,
    updatedAt: new Date().toISOString(),
    sourceLabel:
      daoFilter === 'all'
        ? 'Gemini Flash Analysis · All DAOs'
        : `Gemini Flash Analysis · ${daoFilter.toUpperCase()}`,
  };

  return {
    hud: hudState,
    companionAnswer: parsed.companion_answer || parsed.card_1_brief.summary,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // GET /api/state
  app.get('/api/state', (_req, res) => {
    res.json({
      communities,
      proposals,
      telegramFeed,
      hud: hudState,
    });
  });

  // POST /api/analyze
  app.post('/api/analyze', async (req, res) => {
    try {
      const { query, daoId } = req.body as { query?: unknown; daoId?: unknown };
      if (typeof query !== 'string' || query.trim().length === 0) {
        res.status(400).json({ error: 'Please enter a governance query or discussion snippet.' });
        return;
      }
      if (query.length > 4000) {
        res.status(400).json({ error: 'Query exceeds 4,000 character limit.' });
        return;
      }

      const validDao: DaoId | 'all' =
        daoId === 'uniswap' || daoId === 'arbitrum' || daoId === 'optimism' ? daoId : 'all';

      const { hud, companionAnswer } = await runGeminiAnalysis(query.trim(), validDao);
      res.json({
        card_1_brief: hud.card_1_brief,
        card_2_actions: hud.card_2_actions,
        card_3_watch: hud.card_3_watch,
        hud,
        companionAnswer,
      });
    } catch (err) {
      const { message, status } = extractReadableError(err);
      res.status(status).json({ error: message });
    }
  });

  // POST /api/telegram
  app.post('/api/telegram', async (req, res) => {
    try {
      const { commandOrText, daoId } = req.body as {
        commandOrText?: unknown;
        daoId?: unknown;
      };

      if (typeof commandOrText !== 'string' || commandOrText.trim().length === 0) {
        res.status(400).json({ error: 'Message or command cannot be empty.' });
        return;
      }
      if (commandOrText.length > 1000) {
        res.status(400).json({ error: 'Message exceeds 1,000 characters.' });
        return;
      }

      const raw = commandOrText.trim();
      const validDao: DaoId | 'all' =
        daoId === 'uniswap' || daoId === 'arbitrum' || daoId === 'optimism' ? daoId : 'all';

      const userMsg: TelegramMessage = {
        id: `tg-${Date.now()}-u`,
        sender: 'You (Delegate)',
        handle: '@delegate_you',
        role: 'user',
        daoId: validDao,
        text: raw,
        timestamp: nowUtcLabel(),
        command: raw.startsWith('/') ? raw.split(/\s+/)[0] : undefined,
      };
      telegramFeed = [...telegramFeed, userMsg].slice(-40);

      // Handle /proposals
      if (/^\/proposals\b/i.test(raw)) {
        const arg = raw.replace(/^\/proposals\s*/i, '').trim().toLowerCase();
        const filtered = arg
          ? proposals.filter(
              (p) => p.daoId === arg || p.daoName.toLowerCase().includes(arg) || p.id.toLowerCase().includes(arg)
            )
          : proposals;
        const list = filtered.length > 0 ? filtered : proposals;
        const summaryLines = list.map(
          (p) => `${p.id} (${p.daoName}): ${p.title} [${p.voteStatus} · Ends ${p.deadline}]`
        );

        const botMsg: TelegramMessage = {
          id: `tg-${Date.now()}-b`,
          sender: 'DAO Lens Bot',
          handle: '@daolens_bot',
          role: 'bot',
          daoId: validDao,
          text: `Active Governance Proposals (${list.length}):\n${summaryLines.join('\n')}`,
          timestamp: nowUtcLabel(),
          command: '/proposals',
        };
        telegramFeed = [...telegramFeed, botMsg].slice(-40);

        const top = list[0];
        const enforced = enforceHudByteLimits(
          {
            headline: `${list.length} active proposals synced via Telegram`,
            summary: list
              .slice(0, 2)
              .map((p) => `${p.id}: ${p.voteStatus}`)
              .join('\n'),
            sentiment: 'Active Voting Window',
          },
          hudState.card_2_actions,
          {
            proposal_id: top.id,
            active_proposal: `${top.id}: ${top.title}`,
            deadline: top.deadline,
            vote_status: top.voteStatus,
            recommendation: top.recommendation,
          }
        );

        hudState = {
          ...enforced,
          updatedAt: new Date().toISOString(),
          sourceLabel: 'Telegram Bot · /proposals',
        };

        res.json({ telegramFeed, hud: hudState, proposals });
        return;
      }

      // Handle /vote <id> <FOR|AGAINST|ABSTAIN>
      const voteMatch = raw.match(/^\/vote\s+([A-Za-z0-9_-]+)\s+(FOR|AGAINST|ABSTAIN)\b/i);
      if (/^\/vote\b/i.test(raw)) {
        if (!voteMatch) {
          const botErr: TelegramMessage = {
            id: `tg-${Date.now()}-b`,
            sender: 'DAO Lens Bot',
            handle: '@daolens_bot',
            role: 'bot',
            daoId: validDao,
            text: 'Usage: /vote <proposal-id> <FOR|AGAINST|ABSTAIN> (example: /vote UNI-64 FOR)',
            timestamp: nowUtcLabel(),
            command: '/vote',
          };
          telegramFeed = [...telegramFeed, botErr].slice(-40);
          res.json({ telegramFeed, hud: hudState, proposals });
          return;
        }

        const targetId = voteMatch[1].toUpperCase();
        const choice = voteMatch[2].toUpperCase() as VoteRecommendation;

        const idx = proposals.findIndex(
          (p) => p.id.toUpperCase() === targetId || p.id.toUpperCase().includes(targetId)
        );

        if (idx === -1) {
          const botMissing: TelegramMessage = {
            id: `tg-${Date.now()}-b`,
            sender: 'DAO Lens Bot',
            handle: '@daolens_bot',
            role: 'bot',
            daoId: validDao,
            text: `Proposal "${targetId}" not found. Active IDs: ${proposals.map((p) => p.id).join(', ')}.`,
            timestamp: nowUtcLabel(),
            command: '/vote',
          };
          telegramFeed = [...telegramFeed, botMissing].slice(-40);
          res.json({ telegramFeed, hud: hudState, proposals });
          return;
        }

        const prop = proposals[idx];
        const nextFor = choice === 'FOR' ? Math.min(99, prop.forPercent + 1) : prop.forPercent;
        const nextAgainst =
          choice === 'AGAINST' ? Math.min(99, prop.againstPercent + 1) : prop.againstPercent;
        const updatedProp: GovernanceProposal = {
          ...prop,
          forPercent: nextFor,
          againstPercent: nextAgainst,
          userVote: choice,
          recommendation: choice,
          voteStatus: `Voted ${choice} · ${nextFor}% FOR`,
        };
        proposals = proposals.map((p, i) => (i === idx ? updatedProp : p));

        // Update matching action item as completed if it references this proposal or DAO
        const nextActions = hudState.card_2_actions.map((act) =>
          act.title.toUpperCase().includes(updatedProp.id) ||
          act.dao.toLowerCase() === updatedProp.daoId
            ? { ...act, completed: true }
            : act
        );

        const enforced = enforceHudByteLimits(
          {
            headline: `Vote recorded: ${updatedProp.id} (${choice})`,
            summary: `${updatedProp.daoName} ballot signed.\nCurrent tally: ${updatedProp.forPercent}% FOR (${updatedProp.quorumPercent}% quorum).`,
            sentiment: `Cast: ${choice}`,
          },
          nextActions,
          {
            proposal_id: updatedProp.id,
            active_proposal: `${updatedProp.id}: ${updatedProp.title}`,
            deadline: updatedProp.deadline,
            vote_status: updatedProp.voteStatus,
            recommendation: choice,
          }
        );

        hudState = {
          ...enforced,
          updatedAt: new Date().toISOString(),
          sourceLabel: `Telegram Bot · /vote ${updatedProp.id} ${choice}`,
        };

        const botConfirm: TelegramMessage = {
          id: `tg-${Date.now()}-b`,
          sender: 'DAO Lens Bot',
          handle: '@daolens_bot',
          role: 'bot',
          daoId: updatedProp.daoId,
          text: `Ballot recorded for ${updatedProp.id} (${updatedProp.daoName}): ${choice}. G2 Governance Watch updated in real time.`,
          timestamp: nowUtcLabel(),
          command: '/vote',
        };
        telegramFeed = [...telegramFeed, botConfirm].slice(-40);

        res.json({ telegramFeed, hud: hudState, proposals });
        return;
      }

      // Handle /ask <question>
      if (/^\/ask\b/i.test(raw)) {
        const question = raw.replace(/^\/ask\s*/i, '').trim();
        if (!question) {
          const botHelp: TelegramMessage = {
            id: `tg-${Date.now()}-b`,
            sender: 'DAO Lens Bot',
            handle: '@daolens_bot',
            role: 'bot',
            daoId: validDao,
            text: 'Usage: /ask <question> (example: /ask Should delegates approve UNI-64?)',
            timestamp: nowUtcLabel(),
            command: '/ask',
          };
          telegramFeed = [...telegramFeed, botHelp].slice(-40);
          res.json({ telegramFeed, hud: hudState, proposals });
          return;
        }

        const { hud, companionAnswer } = await runGeminiAnalysis(
          question,
          validDao,
          'Triggered via Telegram /ask command'
        );

        const botReply: TelegramMessage = {
          id: `tg-${Date.now()}-b`,
          sender: 'DAO Lens Bot',
          handle: '@daolens_bot',
          role: 'bot',
          daoId: validDao,
          text: `${companionAnswer}\n\nHUD Brief: ${hud.card_1_brief.headline} · Rec: ${hud.card_3_watch.recommendation}`,
          timestamp: nowUtcLabel(),
          command: '/ask',
        };
        telegramFeed = [...telegramFeed, botReply].slice(-40);

        res.json({ telegramFeed, hud, proposals, companionAnswer });
        return;
      }

      // General Telegram discussion message
      res.json({ telegramFeed, hud: hudState, proposals });
    } catch (err) {
      const { message, status } = extractReadableError(err);
      res.status(status).json({ error: message, telegramFeed });
    }
  });

  // PATCH /api/actions/:id
  app.patch('/api/actions/:id', (req, res) => {
    const { id } = req.params;
    const { completed } = req.body as { completed?: unknown };
    if (typeof completed !== 'boolean') {
      res.status(400).json({ error: 'completed boolean is required.' });
      return;
    }

    const updatedActions = hudState.card_2_actions.map((item) =>
      item.id === id ? { ...item, completed } : item
    );

    const enforced = enforceHudByteLimits(
      hudState.card_1_brief,
      updatedActions,
      hudState.card_3_watch
    );

    hudState = {
      ...enforced,
      updatedAt: new Date().toISOString(),
      sourceLabel: hudState.sourceLabel,
    };

    res.json({ hud: hudState });
  });

  // POST /api/watch — Focus a specific proposal on Card 3
  app.post('/api/watch', (req, res) => {
    const { proposalId } = req.body as { proposalId?: unknown };
    if (typeof proposalId !== 'string') {
      res.status(400).json({ error: 'proposalId is required.' });
      return;
    }

    const found = proposals.find((p) => p.id === proposalId);
    if (!found) {
      res.status(404).json({ error: 'Proposal not found.' });
      return;
    }

    const enforced = enforceHudByteLimits(hudState.card_1_brief, hudState.card_2_actions, {
      proposal_id: found.id,
      active_proposal: `${found.id}: ${found.title}`,
      deadline: found.deadline,
      vote_status: found.voteStatus,
      recommendation: found.userVote ?? found.recommendation,
    });

    hudState = {
      ...enforced,
      updatedAt: new Date().toISOString(),
      sourceLabel: `Watching ${found.id} (${found.daoName})`,
    };

    res.json({ hud: hudState });
  });

  // Mount Vite middleware in dev, or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DAO Lens server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DAO Lens server:', err);
  process.exit(1);
});
