import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Mic,
  MicOff,
  Send,
  Square,
  ArrowUpRight,
  MessageSquare,
} from 'lucide-react';
import {
  DaoCommunity,
  DaoId,
  G2HudData,
  GovernanceProposal,
  TelegramMessage,
} from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface PhoneCompanionProps {
  communities: DaoCommunity[];
  proposals: GovernanceProposal[];
  telegramFeed: TelegramMessage[];
  hud: G2HudData;
  selectedDao: DaoId | 'all';
  onSelectDao: (dao: DaoId | 'all') => void;
  companionAnswer: string | null;
  isAnalyzing: boolean;
  isSendingTelegram: boolean;
  errorBanner: string | null;
  onAnalyze: (query: string) => Promise<void>;
  onSendTelegram: (commandOrText: string) => Promise<void>;
  onToggleAction: (actionId: string, completed: boolean) => Promise<void>;
  onWatchProposal: (proposalId: string) => Promise<void>;
}

export const PhoneCompanion: React.FC<PhoneCompanionProps> = ({
  communities,
  proposals,
  telegramFeed,
  hud,
  selectedDao,
  onSelectDao,
  companionAnswer,
  isAnalyzing,
  isSendingTelegram,
  errorBanner,
  onAnalyze,
  onSendTelegram,
  onToggleAction,
  onWatchProposal,
}) => {
  const [queryInput, setQueryInput] = useState(
    'Summarize the key risks and delegate sentiment on UNI-64 v4 fee switch and ARB-142 Stylus grants.'
  );
  const [telegramInput, setTelegramInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [telegramFeed.length]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleToggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote('Browser speech recognition is unavailable in this browser. Type your query below.');
      return;
    }

    setVoiceNote(null);
    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      if (transcript.trim()) {
        setQueryInput(transcript.trim());
      }
    };

    recognition.onerror = (ev) => {
      setIsListening(false);
      if (ev.error === 'not-allowed') {
        setVoiceNote('Microphone access denied. Allow microphone permission or type your query.');
      } else {
        setVoiceNote(`Voice capture stopped (${ev.error}).`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim() || isAnalyzing) return;
    await onAnalyze(queryInput.trim());
  };

  const handleTelegramSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!telegramInput.trim() || isSendingTelegram) return;
    const msg = telegramInput.trim();
    setTelegramInput('');
    await onSendTelegram(msg);
  };

  const visibleProposals =
    selectedDao === 'all'
      ? proposals
      : proposals.filter((p) => p.daoId === selectedDao);

  const visibleMessages =
    selectedDao === 'all'
      ? telegramFeed
      : telegramFeed.filter((m) => m.daoId === selectedDao || m.daoId === 'all' || !m.daoId);

  return (
    <div className="flex flex-col gap-6">
      {/* Connected DAO Communities */}
      <section id="communities" className="rounded-xl border border-white/10 bg-[#11161D] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/8">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Connected DAO Communities
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Uniswap, Arbitrum, and Optimism delegate governance streams
            </p>
          </div>

          {/* Interactive Filter Segmented Control */}
          <div className="flex items-center gap-1 rounded-lg bg-[#090C10] p-1 border border-white/8">
            <button
              type="button"
              onClick={() => onSelectDao('all')}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedDao === 'all'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All DAOs
            </button>
            {communities.map((dao) => (
              <button
                key={dao.id}
                type="button"
                onClick={() => onSelectDao(dao.id)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedDao === dao.id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {dao.name}
              </button>
            ))}
          </div>
        </div>

        {/* Community Table Strip */}
        <div className="mt-3 divide-y divide-white/8">
          {communities
            .filter((c) => selectedDao === 'all' || c.id === selectedDao)
            .map((dao) => (
              <div
                key={dao.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-medium text-slate-100">{dao.name}</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-400">{dao.ticker}</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="tabular-nums text-slate-400">Treasury {dao.treasury}</span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums text-slate-400">
                  <span>Power {dao.votingPower}</span>
                  <span className="text-slate-600" aria-hidden="true">/</span>
                  <span>Quorum {dao.quorumProgress}</span>
                </div>
              </div>
            ))}
        </div>

        {/* Active Proposals List */}
        <div className="mt-4 pt-4 border-t border-white/8">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-300">
              Active Governance Proposals
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {visibleProposals.length} active
            </span>
          </div>
          <div className="divide-y divide-white/8">
            {visibleProposals.map((prop) => {
              const isWatched = hud.card_3_watch.proposal_id === prop.id;
              return (
                <div
                  key={prop.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono font-semibold text-slate-200">{prop.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{prop.daoName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{prop.voteStatus}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Ends {prop.deadline}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-100 truncate">
                      {prop.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onWatchProposal(prop.id)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isWatched
                        ? 'border-[#00FF66]/45 bg-[#0A1F13] text-[#00FF66]'
                        : 'border-white/12 bg-[#0C1016] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {isWatched ? 'On G2 Watch' : 'Send to G2 Watch'}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Gemini Governance Query & AI Brief */}
      <section id="analyzer" className="rounded-xl border border-white/10 bg-[#11161D] p-5">
        <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-white/8">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Governance Analyzer & Voice Query
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Analyze proposals or voice queries with Gemini Flash and push to G2 HUD
            </p>
          </div>
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-500/35 bg-red-950/35 px-4 py-3 text-xs text-red-200"
          >
            {errorBanner}
          </div>
        )}

        <form onSubmit={handleAnalyzeSubmit} className="mt-4 space-y-3">
          <label htmlFor="governance-query" className="sr-only">
            Governance discussion or voice query
          </label>
          <textarea
            id="governance-query"
            rows={3}
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Paste a DAO proposal discussion or ask a governance question..."
            className="w-full rounded-lg border border-white/12 bg-[#090C10] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00FF66]/60 focus:outline-none"
          />

          {voiceNote && (
            <p className="text-xs text-amber-300">{voiceNote}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isListening
                  ? 'border-[#00FF66]/60 bg-[#0B2214] text-[#00FF66]'
                  : 'border-white/12 bg-[#0C1016] text-slate-200 hover:border-white/25'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Listening (Stop)
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  Voice Query
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={isAnalyzing || !queryInput.trim()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#00FF66] px-4 text-xs font-semibold text-[#050A06] transition-opacity hover:opacity-90 disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              {isAnalyzing ? 'Analyzing with Gemini...' : 'Analyze & Sync HUD'}
            </button>
          </div>
        </form>

        {/* Gemini AI Summary Output */}
        <div className="mt-5 pt-4 border-t border-white/8 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="font-medium text-slate-200">Latest Gemini Brief</span>
            <span className="font-mono tabular-nums">
              Sentiment: {hud.card_1_brief.sentiment} · Rec: {hud.card_3_watch.recommendation}
            </span>
          </div>
          <p className="text-sm font-medium text-slate-100">
            {hud.card_1_brief.headline}
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            {companionAnswer || hud.card_1_brief.summary.replace(/\n/g, ' ')}
          </p>
        </div>
      </section>

      {/* Live Telegram Bot Feed */}
      <section id="telegram-feed" className="rounded-xl border border-white/10 bg-[#11161D] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3 border-b border-white/8">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Telegram Governance Feed
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              @daolens_bot · Supports /proposals, /ask &lt;question&gt;, and /vote &lt;id&gt; FOR
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {visibleMessages.length} messages
          </span>
        </div>

        {/* Feed Messages */}
        <div className="companion-scroll mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
          {visibleMessages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-lg border border-white/8 bg-[#0C1016] px-3.5 py-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-medium ${
                      msg.role === 'bot'
                        ? 'text-[#00FF66]'
                        : msg.role === 'user'
                        ? 'text-sky-300'
                        : 'text-slate-200'
                    }`}
                  >
                    {msg.sender}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{msg.handle}</span>
                </div>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-200">
                {msg.text}
              </p>
            </div>
          ))}
          <div ref={feedEndRef} />
        </div>

        {/* Quick Command Buttons */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSendingTelegram}
            onClick={() => onSendTelegram('/proposals')}
            className="inline-flex h-8 items-center rounded-md border border-white/12 bg-[#090C10] px-3 font-mono text-[11px] text-slate-300 transition-colors hover:border-[#00FF66]/45 hover:text-[#00FF66] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            /proposals
          </button>
          <button
            type="button"
            disabled={isSendingTelegram}
            onClick={() =>
              onSendTelegram('/ask Should delegates support ARB-142 Stylus grants?')
            }
            className="inline-flex h-8 items-center rounded-md border border-white/12 bg-[#090C10] px-3 font-mono text-[11px] text-slate-300 transition-colors hover:border-[#00FF66]/45 hover:text-[#00FF66] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            /ask ARB-142 risks?
          </button>
          <button
            type="button"
            disabled={isSendingTelegram}
            onClick={() => onSendTelegram('/vote UNI-64 FOR')}
            className="inline-flex h-8 items-center rounded-md border border-white/12 bg-[#090C10] px-3 font-mono text-[11px] text-slate-300 transition-colors hover:border-[#00FF66]/45 hover:text-[#00FF66] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            /vote UNI-64 FOR
          </button>
        </div>

        {/* Telegram Command Input */}
        <form onSubmit={handleTelegramSubmit} className="mt-3 flex items-center gap-2">
          <label htmlFor="telegram-command" className="sr-only">
            Telegram bot command or message
          </label>
          <div className="relative flex-1">
            <MessageSquare
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              id="telegram-command"
              type="text"
              value={telegramInput}
              onChange={(e) => setTelegramInput(e.target.value)}
              placeholder="Send /proposals, /ask <question>, or /vote UNI-64 FOR..."
              className="h-10 w-full rounded-lg border border-white/12 bg-[#090C10] pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00FF66]/60 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isSendingTelegram || !telegramInput.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-slate-800 px-4 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {isSendingTelegram ? 'Sending...' : 'Send'}
          </button>
        </form>
      </section>

      {/* Interactive My Actions Checklist */}
      <section id="actions-queue" className="rounded-xl border border-white/10 bg-[#11161D] p-5">
        <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-white/8">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              My Actions Checklist
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Synced bidirectionally with G2 Card 02 (max 60 chars per task)
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {hud.card_2_actions.filter((a) => a.completed).length}/
            {hud.card_2_actions.length} done
          </span>
        </div>

        <ul className="mt-3 divide-y divide-white/8">
          {hud.card_2_actions.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onToggleAction(item.id, !item.completed)}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:bg-white/[0.02] rounded-md px-1"
              >
                <span className="flex items-center gap-3 min-w-0">
                  {item.completed ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-[#00FF66]" aria-hidden="true" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                  <span
                    className={`text-sm truncate ${
                      item.completed ? 'text-slate-500 line-through' : 'text-slate-100'
                    }`}
                  >
                    {item.title}
                  </span>
                </span>
                <span className="flex items-center gap-2 shrink-0 text-xs text-slate-400 font-mono tabular-nums">
                  <span>{item.dao}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.deadline}</span>
                </span>
              </button>
            </li>
          ))}
          {hud.card_2_actions.length === 0 && (
            <li className="py-4 text-xs text-slate-400">
              No actions extracted yet. Run a governance analysis above to populate your G2 checklist.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
};
