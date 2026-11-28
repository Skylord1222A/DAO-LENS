import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, CircleDot } from 'lucide-react';
import {
  formatCard1Text,
  formatCard2Text,
  formatCard3Text,
  G2HudData,
  utf8ByteLength,
} from '../types';

interface G2HudViewportProps {
  hud: G2HudData;
  isSyncing: boolean;
  onToggleAction: (actionId: string, completed: boolean) => void;
  onCycleWatchProposal: () => void;
}

type HudCardIndex = 0 | 1 | 2;

const CARD_TITLES = [
  '01 / DAO BRIEF',
  '02 / MY ACTIONS',
  '03 / GOVERNANCE WATCH',
] as const;

export const G2HudViewport: React.FC<G2HudViewportProps> = ({
  hud,
  isSyncing,
  onToggleAction,
  onCycleWatchProposal,
}) => {
  const [activeCard, setActiveCard] = useState<HudCardIndex>(0);
  const [actionCursor, setActionCursor] = useState<number>(0);
  const [tapFeedback, setTapFeedback] = useState<string | null>(null);

  const cardTexts = useMemo(() => {
    const c1 = formatCard1Text(hud.card_1_brief);
    const c2 = formatCard2Text(hud.card_2_actions);
    const c3 = formatCard3Text(hud.card_3_watch);
    return [c1, c2, c3] as const;
  }, [hud]);

  const cardBytes = useMemo(
    () => [
      utf8ByteLength(cardTexts[0]),
      utf8ByteLength(cardTexts[1]),
      utf8ByteLength(cardTexts[2]),
    ],
    [cardTexts]
  );

  const activeBytes = cardBytes[activeCard];
  const allWithinLimit = cardBytes.every((b) => b <= 999);

  const triggerFeedback = (msg: string) => {
    setTapFeedback(msg);
    window.setTimeout(() => {
      setTapFeedback((prev) => (prev === msg ? null : prev));
    }, 1400);
  };

  const handlePrev = () => {
    setActiveCard((prev) => ((prev + 2) % 3) as HudCardIndex);
  };

  const handleNext = () => {
    setActiveCard((prev) => ((prev + 1) % 3) as HudCardIndex);
  };

  const handleTap = () => {
    if (activeCard === 0) {
      setActiveCard(1);
      triggerFeedback('Opened Actions');
      return;
    }

    if (activeCard === 1) {
      const actions = hud.card_2_actions;
      if (actions.length === 0) {
        setActiveCard(2);
        return;
      }
      const safeIdx = actionCursor % actions.length;
      const target = actions[safeIdx];
      onToggleAction(target.id, !target.completed);
      setActionCursor((safeIdx + 1) % actions.length);
      triggerFeedback(target.completed ? 'Marked Pending' : 'Marked Done');
      return;
    }

    onCycleWatchProposal();
    triggerFeedback('Cycled Proposal');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleTap();
    }
  };

  const briefLines = hud.card_1_brief.summary
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 3);

  return (
    <section
      id="g2-waveguide"
      aria-label="Even Realities G2 Smart Glasses HUD"
      className="flex flex-col gap-5"
    >
      {/* Section Header */}
      <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-slate-100">
            Even Realities G2 Waveguide HUD
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            576 × 288 monochrome optical projection · {hud.sourceLabel}
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap shrink-0">
          {isSyncing ? 'Syncing HUD...' : '576 × 288 px'}
        </span>
      </div>

      {/* Hardware Optical Frame Container */}
      <div
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="rounded-xl border border-white/10 bg-[#101412] p-4 sm:p-5 outline-none focus-visible:ring-2 focus-visible:ring-[#00FF66]/60"
      >
        {/* Outer Temple / Frame Top Bar */}
        <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono tracking-tight">G2 BINOCULAR WAVEGUIDE</span>
          <span className="font-mono tabular-nums">
            CARD {activeCard + 1} OF 3 · {activeBytes} B / 999 B
          </span>
        </div>

        {/* Exact 576 x 288 Monochrome Viewport */}
        <div className="w-full overflow-x-auto pb-1">
          <div
            className="g2-waveguide-surface relative mx-auto w-[576px] h-[288px] shrink-0 overflow-hidden rounded-lg border border-[#00FF66]/35 p-5 flex flex-col justify-between select-none"
            style={{ color: '#00FF66' }}
          >
            {/* Subtle corner optical alignment ticks */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t border-l border-[#00FF66]/45"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t border-r border-[#00FF66]/45"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b border-l border-[#00FF66]/45"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b border-r border-[#00FF66]/45"
            />

            {/* Top HUD Chrome */}
            <div className="flex items-center justify-between border-b border-[#00FF66]/25 pb-2 font-mono text-xs tracking-wide g2-phosphor-glow">
              <span className="font-semibold">{CARD_TITLES[activeCard]}</span>
              <div className="flex items-center gap-3 tabular-nums">
                {tapFeedback && (
                  <span className="text-[11px] opacity-90">{tapFeedback}</span>
                )}
                <span className="opacity-80">
                  {activeBytes}B
                </span>
              </div>
            </div>

            {/* Active Card Content */}
            <div className="relative flex-1 py-3 overflow-hidden font-mono">
              <AnimatePresence mode="wait">
                {activeCard === 0 && (
                  <motion.div
                    key="card-0"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="flex h-full flex-col justify-between g2-phosphor-glow"
                  >
                    <div className="space-y-2.5">
                      <p className="text-[15px] font-semibold leading-snug tracking-tight">
                        {hud.card_1_brief.headline}
                      </p>
                      <div className="space-y-1 text-[13px] leading-relaxed opacity-90">
                        {briefLines.map((line, idx) => (
                          <p key={idx} className="line-clamp-1">
                            {line}
                          </p>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#00FF66]/20 pt-2 text-xs">
                      <span>SENTIMENT: {hud.card_1_brief.sentiment}</span>
                      <span className="opacity-75">TAP: OPEN ACTIONS</span>
                    </div>
                  </motion.div>
                )}

                {activeCard === 1 && (
                  <motion.div
                    key="card-1"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="flex h-full flex-col justify-between g2-phosphor-glow"
                  >
                    <ul className="space-y-2 text-[12.5px] leading-snug">
                      {hud.card_2_actions.slice(0, 4).map((item, idx) => {
                        const isCursor =
                          idx === actionCursor % Math.max(1, hud.card_2_actions.length);
                        return (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <span className="w-2.5 shrink-0">
                                {isCursor ? '>' : ' '}
                              </span>
                              <span className="shrink-0">
                                {item.completed ? '[x]' : '[ ]'}
                              </span>
                              <span
                                className={`truncate ${
                                  item.completed ? 'opacity-55 line-through' : ''
                                }`}
                              >
                                {item.title}
                              </span>
                            </span>
                            <span className="shrink-0 tabular-nums opacity-80">
                              {item.deadline}
                            </span>
                          </li>
                        );
                      })}
                      {hud.card_2_actions.length === 0 && (
                        <li className="opacity-80">No pending governance actions.</li>
                      )}
                    </ul>
                    <div className="flex items-center justify-between border-t border-[#00FF66]/20 pt-2 text-xs">
                      <span className="tabular-nums">
                        {hud.card_2_actions.filter((a) => a.completed).length}/
                        {hud.card_2_actions.length} COMPLETED
                      </span>
                      <span className="opacity-75">TAP: TOGGLE SELECTED</span>
                    </div>
                  </motion.div>
                )}

                {activeCard === 2 && (
                  <motion.div
                    key="card-2"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="flex h-full flex-col justify-between g2-phosphor-glow"
                  >
                    <div className="space-y-2">
                      <p className="text-[14px] font-semibold leading-snug line-clamp-2">
                        {hud.card_3_watch.active_proposal}
                      </p>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1 text-xs tabular-nums">
                        <div>
                          <span className="opacity-70">DEADLINE: </span>
                          <span>{hud.card_3_watch.deadline}</span>
                        </div>
                        <div>
                          <span className="opacity-70">STATUS: </span>
                          <span>{hud.card_3_watch.vote_status}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#00FF66]/20 pt-2 text-xs">
                      <span className="font-semibold tracking-wide">
                        REC: {hud.card_3_watch.recommendation}
                      </span>
                      <span className="opacity-75">TAP: NEXT PROPOSAL</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom HUD Pager Bars */}
            <div className="flex items-center justify-between border-t border-[#00FF66]/20 pt-2 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                {[0, 1, 2].map((idx) => (
                  <span
                    key={idx}
                    className={`h-1 transition-all duration-150 ${
                      activeCard === idx
                        ? 'w-7 bg-[#00FF66]'
                        : 'w-3 bg-[#00FF66]/25'
                    }`}
                  />
                ))}
              </div>
              <span className="opacity-75 tabular-nums">
                LEFT: PREV · RING: TAP · RIGHT: NEXT
              </span>
            </div>
          </div>
        </div>

        {/* Clickable Hardware Controls (Temple & R1 Ring) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#171C19] px-4 text-xs font-medium text-slate-200 transition-colors hover:border-[#00FF66]/50 hover:text-[#00FF66] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF66]/60 whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>

            <button
              type="button"
              onClick={handleTap}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#00FF66]/40 bg-[#0B1D12] px-4 text-xs font-medium text-[#00FF66] transition-colors hover:bg-[#102B1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF66]/60 whitespace-nowrap shrink-0"
            >
              <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
              Tap (R1 Ring)
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-[#171C19] px-4 text-xs font-medium text-slate-200 transition-colors hover:border-[#00FF66]/50 hover:text-[#00FF66] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF66]/60 whitespace-nowrap shrink-0"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
            {([0, 1, 2] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveCard(idx)}
                className={`h-8 rounded-md px-3 font-mono text-xs transition-colors whitespace-nowrap shrink-0 ${
                  activeCard === idx
                    ? 'bg-[#00FF66]/15 text-[#00FF66]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Byte Budget Verification Table */}
      <div className="rounded-xl border border-white/10 bg-[#11161D] p-4">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/8">
          <span className="text-xs font-medium text-slate-200">
            Firmware Payload Verification (Limit: 999 B/card)
          </span>
          <span
            className={`font-mono text-xs tabular-nums ${
              allWithinLimit ? 'text-[#00FF66]' : 'text-amber-400'
            }`}
          >
            {allWithinLimit ? 'Verified Under 999 B' : 'Budget Exceeded'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-3">
          {CARD_TITLES.map((title, idx) => {
            const bytes = cardBytes[idx];
            const pct = Math.min(100, Math.round((bytes / 999) * 100));
            const isSelected = activeCard === idx;
            return (
              <button
                key={title}
                type="button"
                onClick={() => setActiveCard(idx as HudCardIndex)}
                className={`flex flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#00FF66]/45 bg-[#08150D]'
                    : 'border-white/8 bg-[#0C1016] hover:border-white/20'
                }`}
              >
                <span className="font-mono text-[11px] text-slate-400 truncate">
                  {title}
                </span>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-sm font-semibold tabular-nums text-slate-100">
                    {bytes} B
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {pct}%
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-200 ${
                      bytes < 900
                        ? 'bg-[#00FF66]'
                        : bytes <= 999
                        ? 'bg-amber-400'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
