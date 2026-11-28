import { useCallback, useEffect, useState } from 'react';
import { PhoneCompanion } from './components/PhoneCompanion';
import { G2HudViewport } from './components/G2HudViewport';
import {
  AppStateResponse,
  DaoCommunity,
  DaoId,
  G2HudData,
  GovernanceProposal,
  TelegramMessage,
} from './types';

export default function App() {
  const [communities, setCommunities] = useState<DaoCommunity[]>([]);
  const [proposals, setProposals] = useState<GovernanceProposal[]>([]);
  const [telegramFeed, setTelegramFeed] = useState<TelegramMessage[]>([]);
  const [hud, setHud] = useState<G2HudData | null>(null);
  const [selectedDao, setSelectedDao] = useState<DaoId | 'all'>('all');
  const [companionAnswer, setCompanionAnswer] = useState<string | null>(null);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      setErrorBanner(null);
      const res = await fetch('/api/state');
      if (!res.ok) {
        throw new Error(`Failed to load DAO state (${res.status})`);
      }
      const data = (await res.json()) as AppStateResponse;
      setCommunities(data.communities);
      setProposals(data.proposals);
      setTelegramFeed(data.telegramFeed);
      setHud(data.hud);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to connect to DAO Lens backend.'
      );
    } finally {
      setIsLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleAnalyze = async (query: string) => {
    setIsAnalyzing(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, daoId: selectedDao }),
      });
      const payload = (await res.json()) as {
        error?: string;
        hud?: G2HudData;
        companionAnswer?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error || `Analysis failed (${res.status})`);
      }
      if (payload.hud) {
        setHud(payload.hud);
      }
      if (payload.companionAnswer) {
        setCompanionAnswer(payload.companionAnswer);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSendTelegram = async (commandOrText: string) => {
    setIsSendingTelegram(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commandOrText, daoId: selectedDao }),
      });
      const payload = (await res.json()) as {
        error?: string;
        telegramFeed?: TelegramMessage[];
        hud?: G2HudData;
        proposals?: GovernanceProposal[];
        companionAnswer?: string;
      };
      if (payload.telegramFeed) {
        setTelegramFeed(payload.telegramFeed);
      }
      if (!res.ok) {
        throw new Error(payload.error || `Telegram command failed (${res.status})`);
      }
      if (payload.hud) {
        setHud(payload.hud);
      }
      if (payload.proposals) {
        setProposals(payload.proposals);
      }
      if (payload.companionAnswer) {
        setCompanionAnswer(payload.companionAnswer);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Telegram request failed.');
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const handleToggleAction = async (actionId: string, completed: boolean) => {
    if (!hud) return;
    const previousHud = hud;
    setHud({
      ...hud,
      card_2_actions: hud.card_2_actions.map((item) =>
        item.id === actionId ? { ...item, completed } : item
      ),
    });

    try {
      const res = await fetch(`/api/actions/${encodeURIComponent(actionId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed }),
      });
      if (!res.ok) {
        throw new Error('Failed to update action item.');
      }
      const payload = (await res.json()) as { hud: G2HudData };
      setHud(payload.hud);
    } catch (err) {
      setHud(previousHud);
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update action.');
    }
  };

  const handleWatchProposal = async (proposalId: string) => {
    setErrorBanner(null);
    try {
      const res = await fetch('/api/watch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId }),
      });
      const payload = (await res.json()) as { error?: string; hud?: G2HudData };
      if (!res.ok) {
        throw new Error(payload.error || 'Failed to update Governance Watch.');
      }
      if (payload.hud) {
        setHud(payload.hud);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update watch.');
    }
  };

  const handleCycleWatchProposal = async () => {
    if (proposals.length === 0 || !hud) return;
    const currentId = hud.card_3_watch.proposal_id;
    const idx = proposals.findIndex((p) => p.id === currentId);
    const nextProposal = proposals[(idx + 1) % proposals.length];
    await handleWatchProposal(nextProposal.id);
  };

  const handleQuickBriefSync = () => {
    const scopeLabel =
      selectedDao === 'all'
        ? 'Uniswap, Arbitrum, and Optimism'
        : selectedDao.toUpperCase();
    void handleAnalyze(
      `Generate an updated executive delegate brief and prioritized personal action checklist for ${scopeLabel}.`
    );
  };

  return (
    <div className="min-h-screen bg-[#090C10] text-slate-100">
      {/* Three-Zone Top Bar */}
      <header className="border-b border-white/10 bg-[#090C10]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            DAO Lens
          </a>

          <nav
            aria-label="Workspace sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
          >
            <a
              href="#communities"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Communities
            </a>
            <a
              href="#analyzer"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Analyzer
            </a>
            <a
              href="#telegram-feed"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Telegram Feed
            </a>
            <a
              href="#actions-queue"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Actions
            </a>
            <a
              href="#g2-waveguide"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              G2 Waveguide
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleQuickBriefSync}
              disabled={isAnalyzing || isLoadingInitial}
              className="h-9 rounded-lg bg-[#00FF66] px-4 text-xs font-semibold text-[#050A06] transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isAnalyzing ? 'Syncing...' : 'Sync G2 Brief'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <main id="top" className="mx-auto max-w-[1440px] px-6 py-8">
        {isLoadingInitial || !hud ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-6">
              <div className="h-52 rounded-xl border border-white/10 bg-[#11161D] animate-pulse" />
              <div className="h-64 rounded-xl border border-white/10 bg-[#11161D] animate-pulse" />
            </div>
            <div className="lg:col-span-6">
              <div className="h-[420px] rounded-xl border border-white/10 bg-[#11161D] animate-pulse" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            {/* Left Panel: Phone Companion Dashboard */}
            <div className="xl:col-span-6">
              <PhoneCompanion
                communities={communities}
                proposals={proposals}
                telegramFeed={telegramFeed}
                hud={hud}
                selectedDao={selectedDao}
                onSelectDao={setSelectedDao}
                companionAnswer={companionAnswer}
                isAnalyzing={isAnalyzing}
                isSendingTelegram={isSendingTelegram}
                errorBanner={errorBanner}
                onAnalyze={handleAnalyze}
                onSendTelegram={handleSendTelegram}
                onToggleAction={handleToggleAction}
                onWatchProposal={handleWatchProposal}
              />
            </div>

            {/* Right Panel: Even Realities G2 576 x 288 Monochrome HUD */}
            <div className="xl:col-span-6 xl:sticky xl:top-8">
              <G2HudViewport
                hud={hud}
                isSyncing={isAnalyzing || isSendingTelegram}
                onToggleAction={(id, completed) => void handleToggleAction(id, completed)}
                onCycleWatchProposal={() => void handleCycleWatchProposal()}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
