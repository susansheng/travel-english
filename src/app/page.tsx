"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { scenarios, getAllPhrases, getTotalCount } from "./data";
import type { Phrase } from "./data";

type SpeedLabel = "慢速" | "正常" | "快速";
const SPEED_MAP: Record<SpeedLabel, number> = { "慢速": 0.7, "正常": 1.0, "快速": 1.3 };
const SPEED_OPTIONS: SpeedLabel[] = ["慢速", "正常", "快速"];

function useMastered() {
  const [mastered, setMastered] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const saved = localStorage.getItem("travel-en-mastered");
      if (saved) setMastered(new Set(JSON.parse(saved)));
    } catch {}
  }, []);

  const toggle = useCallback((id: string) => {
    setMastered((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      localStorage.setItem("travel-en-mastered", JSON.stringify([...next]));
      return next;
    });
  }, []);

  return { mastered, toggle };
}

function useSpeech() {
  const [speaking, setSpeaking] = useState<string | null>(null);
  const speedRef = useRef<SpeedLabel>("正常");
  const [speed, setSpeedState] = useState<SpeedLabel>("正常");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 创建持久化的 audio 元素，避免移动端首次播放限制
  useEffect(() => {
    if (typeof window !== "undefined" && !audioRef.current) {
      const el = document.createElement("audio");
      el.setAttribute("playsinline", "");
      el.setAttribute("webkit-playsinline", "");
      audioRef.current = el;
    }
  }, []);

  const setSpeed = useCallback((s: SpeedLabel) => {
    speedRef.current = s;
    setSpeedState(s);
  }, []);

  const speak = useCallback((text: string, id: string) => {
    const audio = audioRef.current;
    if (!audio) return;

    // 停掉当前播放
    audio.pause();
    audio.currentTime = 0;

    setSpeaking(id);

    // 通过同域 API 路由加载音频，避免跨域问题
    const speedVal = speedRef.current === "慢速" ? "0.5" : speedRef.current === "快速" ? "1" : "0.75";
    const ttsUrl = `/api/tts?text=${encodeURIComponent(text)}&speed=${speedVal}`;

    audio.src = ttsUrl;

    audio.onended = () => setSpeaking(null);
    audio.onerror = () => setSpeaking(null);

    audio.play().catch(() => setSpeaking(null));
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setSpeaking(null);
  }, []);

  return { speaking, speak, stop, speed, setSpeed };
}

/* ====== 播放按钮 ====== */
function PlayButton({
  phraseId,
  text,
  speaking,
  onPlay,
  size = "normal",
}: {
  phraseId: string;
  text: string;
  speaking: string | null;
  onPlay: (text: string, id: string) => void;
  size?: "normal" | "large";
}) {
  const isPlaying = speaking === phraseId;
  const dim = size === "large" ? "w-14 h-14" : "w-11 h-11";
  const iconSize = size === "large" ? 22 : 18;

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onPlay(text, phraseId);
      }}
      className={`relative flex-shrink-0 ${dim} rounded-full flex items-center justify-center transition-all duration-200 active:scale-90
        ${isPlaying ? "bg-[#d4a056]/20 pulse-ring" : "bg-[#2a2420] hover:bg-[#3d3225]"}`}
      aria-label={`播放: ${text}`}
    >
      {isPlaying ? (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <rect x="4" y="3" width="6" height="18" rx="1.5" fill="#d4a056" />
          <rect x="14" y="3" width="6" height="18" rx="1.5" fill="#d4a056" />
        </svg>
      ) : (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <path d="M6 3.5L20 12L6 20.5V3.5Z" fill="#d4a056" />
        </svg>
      )}
    </button>
  );
}

/* ====== 可点击单词的英文句子 ====== */
function ClickableEnglish({
  text,
  onPlayWord,
}: {
  text: string;
  onPlayWord: (word: string) => void;
}) {
  // 按单词和标点拆分，保留空格和标点
  const tokens = text.match(/[\w']+|[^\w\s]+|\s+/g) || [];
  return (
    <p className="text-[15px] leading-relaxed text-[#f0ebe4] font-medium">
      {tokens.map((token, i) => {
        const isWord = /[\w']/.test(token);
        if (!isWord) return <span key={i}>{token}</span>;
        return (
          <span
            key={i}
            onClick={(e) => {
              e.stopPropagation();
              onPlayWord(token);
            }}
            className="cursor-pointer rounded px-0.5 -mx-0.5 active:bg-[#d4a056]/20 active:text-[#e8b86d] transition-colors duration-150"
          >
            {token}
          </span>
        );
      })}
    </p>
  );
}

/* ====== 单个句型卡 ====== */
function PhraseCard({
  phrase,
  isMastered,
  speaking,
  onPlay,
  onPlayWord,
  onToggleMastered,
}: {
  phrase: Phrase;
  isMastered: boolean;
  speaking: string | null;
  onPlay: (text: string, id: string) => void;
  onPlayWord: (word: string) => void;
  onToggleMastered: (id: string) => void;
}) {
  return (
    <div
      className={`flex items-start gap-3 py-3.5 px-3 rounded-xl transition-all duration-200
        ${isMastered ? "phrase-mastered" : "hover:bg-[#1f1f1f]"}`}
    >
      <PlayButton phraseId={phrase.id} text={phrase.en} speaking={speaking} onPlay={onPlay} />
      <div className="flex-1 min-w-0 pt-0.5">
        <ClickableEnglish text={phrase.en} onPlayWord={onPlayWord} />
        <p className="text-[13px] leading-relaxed text-[#9a928a] mt-1">{phrase.zh}</p>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleMastered(phrase.id);
        }}
        className={`flex-shrink-0 w-9 h-9 mt-0.5 rounded-lg flex items-center justify-center transition-all duration-200 active:scale-90
          ${isMastered ? "bg-[#1a2e1f] text-[#5b9a6b]" : "bg-transparent text-[#6b6560] hover:text-[#9a928a]"}`}
        aria-label={isMastered ? "取消已掌握" : "标记为已掌握"}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </button>
    </div>
  );
}

/* ====== 场景卡片 ====== */
function ScenarioCard({
  scenario,
  mastered,
  speaking,
  onPlay,
  onPlayWord,
  onToggleMastered,
}: {
  scenario: (typeof scenarios)[0];
  mastered: Set<string>;
  speaking: string | null;
  onPlay: (text: string, id: string) => void;
  onPlayWord: (word: string) => void;
  onToggleMastered: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const masteredCount = scenario.phrases.filter((p) => mastered.has(p.id)).length;
  const total = scenario.phrases.length;

  return (
    <div className="rounded-2xl bg-[#1a1a1a] border border-[#2a2a2a] overflow-hidden transition-colors duration-200">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3.5 p-4 text-left active:bg-[#222222] transition-colors"
      >
        <span className="text-2xl w-10 h-10 flex items-center justify-center rounded-xl bg-[#2a2420]">
          {scenario.icon}
        </span>
        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-semibold text-[#f0ebe4]">{scenario.title}</h3>
          <p className="text-[12px] text-[#6b6560] mt-0.5 tracking-wide">{scenario.titleEn}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-[12px] text-[#9a928a] tabular-nums">
            {masteredCount}/{total}
          </span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className={`text-[#6b6560] transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </button>

      <div className={`card-content ${expanded ? "expanded" : ""}`}>
        <div>
          <div className="px-3 pb-3 space-y-0.5">
            {scenario.phrases.map((phrase) => (
              <PhraseCard
                key={phrase.id}
                phrase={phrase}
                isMastered={mastered.has(phrase.id)}
                speaking={speaking}
                onPlay={onPlay}
                onPlayWord={onPlayWord}
                onToggleMastered={onToggleMastered}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ====== 随机练习模式 ====== */
function PracticeMode({
  mastered,
  speaking,
  onPlay,
  onToggleMastered,
  onClose,
}: {
  mastered: Set<string>;
  speaking: string | null;
  onPlay: (text: string, id: string) => void;
  onToggleMastered: (id: string) => void;
  onClose: () => void;
}) {
  const allPhrases = getAllPhrases();
  const unmasteredCount = allPhrases.filter((p) => !mastered.has(p.id)).length;
  const [current, setCurrent] = useState<Phrase | null>(null);
  const [revealed, setRevealed] = useState(false);

  const pickRandom = useCallback(() => {
    const pool = allPhrases.filter((p) => !mastered.has(p.id));
    if (pool.length === 0) {
      setCurrent(null);
      return;
    }
    const idx = Math.floor(Math.random() * pool.length);
    setCurrent(pool[idx]);
    setRevealed(false);
  }, [allPhrases, mastered]);

  useEffect(() => {
    pickRandom();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (unmasteredCount === 0 && !current) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0f0f0f]/95 backdrop-blur-sm flex flex-col items-center justify-center p-6">
        <div className="text-5xl mb-4">🎉</div>
        <h2 className="text-xl font-semibold text-[#f0ebe4] mb-2">全部掌握！</h2>
        <p className="text-[#9a928a] text-sm mb-6">
          你已经掌握了所有 {allPhrases.length} 个句型
        </p>
        <button
          onClick={onClose}
          className="px-6 py-3 rounded-xl bg-[#d4a056] text-[#0f0f0f] font-semibold text-sm active:scale-95 transition-transform"
        >
          返回
        </button>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0f0f0f]/98 backdrop-blur-sm flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-[#2a2a2a]">
        <button onClick={onClose} className="text-[#9a928a] text-sm active:opacity-60">
          ← 返回
        </button>
        <span className="text-[12px] text-[#6b6560]">
          剩余 {unmasteredCount} 个未掌握
        </span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <p className="text-[#9a928a] text-lg text-center mb-10 leading-relaxed">
          {current.zh}
        </p>

        {revealed ? (
          <div className="animate-fade-in-up text-center mb-8 flex flex-col items-center gap-5">
            <p className="text-xl font-medium text-[#f0ebe4] leading-relaxed px-4">
              {current.en}
            </p>
            <PlayButton
              phraseId={current.id}
              text={current.en}
              speaking={speaking}
              onPlay={onPlay}
              size="large"
            />
          </div>
        ) : (
          <button
            onClick={() => setRevealed(true)}
            className="px-8 py-4 rounded-2xl border-2 border-dashed border-[#3d3225] text-[#d4a056] text-sm font-medium active:scale-95 transition-transform mb-8"
          >
            点击查看英文
          </button>
        )}
      </div>

      <div className="p-4 pb-8 flex gap-3">
        <button
          onClick={() => {
            onToggleMastered(current.id);
            setTimeout(pickRandom, 200);
          }}
          className="flex-1 py-3.5 rounded-xl bg-[#1a2e1f] text-[#5b9a6b] font-semibold text-sm active:scale-95 transition-transform"
        >
          已掌握 ✓
        </button>
        <button
          onClick={pickRandom}
          className="flex-1 py-3.5 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a] text-[#9a928a] font-semibold text-sm active:scale-95 transition-transform"
        >
          下一个 →
        </button>
      </div>
    </div>
  );
}

/* ====== 语速选择器 ====== */
function SpeedSelector({
  speed,
  onChangeSpeed,
}: {
  speed: SpeedLabel;
  onChangeSpeed: (s: SpeedLabel) => void;
}) {
  return (
    <div className="flex items-center gap-1 bg-[#1a1a1a] rounded-lg p-1 border border-[#2a2a2a]">
      {SPEED_OPTIONS.map((opt) => (
        <button
          key={opt}
          onClick={() => onChangeSpeed(opt)}
          className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-all duration-200
            ${speed === opt ? "bg-[#d4a056]/15 text-[#d4a056]" : "text-[#6b6560] hover:text-[#9a928a]"}`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

/* ====== 主页面 ====== */
export default function Home() {
  const { mastered, toggle } = useMastered();
  const { speaking, speak, stop, speed, setSpeed } = useSpeech();
  const [practiceMode, setPracticeMode] = useState(false);
  const [mounted, setMounted] = useState(false);

  const total = getTotalCount();
  const masteredCount = mastered.size;
  const progress = total > 0 ? (masteredCount / total) * 100 : 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  const handlePlay = useCallback(
    (text: string, id: string) => {
      if (speaking === id) {
        stop();
      } else {
        speak(text, id);
      }
    },
    [speaking, speak, stop]
  );

  const handlePlayWord = useCallback(
    (word: string) => {
      speak(word, `word-${word}-${Date.now()}`);
    },
    [speak]
  );

  if (!mounted) {
    return (
      <div className="min-h-dvh bg-[#0f0f0f] flex items-center justify-center">
        <div className="text-[#6b6560] text-sm">加载中...</div>
      </div>
    );
  }

  return (
    <main className="min-h-dvh bg-[#0f0f0f] pb-8">
      {/* 头部 */}
      <header className="sticky top-0 z-40 bg-[#0f0f0f]/80 backdrop-blur-xl border-b border-[#2a2a2a]">
        <div className="max-w-lg mx-auto px-4 pt-5 pb-4">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h1
                className="text-2xl font-bold tracking-tight text-[#f0ebe4]"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Travel English
              </h1>
              <p className="text-[13px] text-[#9a928a] mt-1">旅游英语 · 英式发音 · 场景练习</p>
            </div>
            <SpeedSelector speed={speed} onChangeSpeed={setSpeed} />
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 bg-[#1a1a1a] rounded-full overflow-hidden border border-[#2a2a2a]">
              <div
                className="h-full progress-bar-fill rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-[12px] text-[#9a928a] tabular-nums whitespace-nowrap">
              {masteredCount} / {total}
            </span>
          </div>
        </div>
      </header>

      {/* 随机练习 */}
      <div className="max-w-lg mx-auto px-4 mt-5 mb-4">
        <button
          onClick={() => setPracticeMode(true)}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#2a2420] to-[#1f2420] border border-[#3d3225] text-[#d4a056] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22" />
            <path d="M18 2l4 4-4 4" />
            <path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2" />
            <path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8" />
            <path d="M18 14l4 4-4 4" />
          </svg>
          随机练习
        </button>
      </div>

      {/* 场景列表 */}
      <div className="max-w-lg mx-auto px-4 space-y-3">
        {scenarios.map((scenario, i) => (
          <div
            key={scenario.id}
            className="animate-fade-in-up"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <ScenarioCard
              scenario={scenario}
              mastered={mastered}
              speaking={speaking}
              onPlay={handlePlay}
              onPlayWord={handlePlayWord}
              onToggleMastered={toggle}
            />
          </div>
        ))}
      </div>

      {/* 底部提示 */}
      <div className="max-w-lg mx-auto px-4 mt-8 text-center">
        <p className="text-[11px] text-[#6b6560] leading-relaxed">
          点击 ▶ 播放整句 · 点击单词播放发音 · 点击 ✓ 标记已掌握
        </p>
      </div>

      {/* 练习模式 */}
      {practiceMode && (
        <PracticeMode
          mastered={mastered}
          speaking={speaking}
          onPlay={handlePlay}
          onToggleMastered={toggle}
          onClose={() => setPracticeMode(false)}
        />
      )}
    </main>
  );
}
