import { useState, useEffect, useRef } from "react";

const MODES = {
  ADD: "add",
  FLASHCARD: "flashcard",
  QUIZ: "quiz",
  TYPING: "typing",
  LISTENING: "listening",
  STATS: "stats",
};

const initialWords = [
  { id: 1, en: "Apple", uz: "Olma", learned: false, attempts: 0, correct: 0 },
  { id: 2, en: "Book", uz: "Kitob", learned: false, attempts: 0, correct: 0 },
  { id: 3, en: "Water", uz: "Suv", learned: false, attempts: 0, correct: 0 },
];

function speak(text) {
  if ("speechSynthesis" in window) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

export default function App() {
  const [words, setWords] = useState(() => {
    try {
      const s = localStorage.getItem("vocab_words");
      return s ? JSON.parse(s) : initialWords;
    } catch { return initialWords; }
  });
  const [mode, setMode] = useState(MODES.ADD);
  const [newEn, setNewEn] = useState("");
  const [newUz, setNewUz] = useState("");
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [quizState, setQuizState] = useState(null);
  const [typingState, setTypingState] = useState(null);
  const [toast, setToast] = useState(null);
  const [darkMode, setDarkMode] = useState(false);
  const [editId, setEditId] = useState(null);
  const typingRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("vocab_words", JSON.stringify(words));
  }, [words]);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 2000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const showToast = (msg, type = "success") => setToast({ msg, type });

  const addWord = () => {
    if (!newEn.trim() || !newUz.trim()) return showToast("Ikkala maydonni to'ldiring!", "error");
    const exists = words.find(w => w.en.toLowerCase() === newEn.trim().toLowerCase());
    if (exists) return showToast("Bu so'z allaqachon bor!", "error");
    const word = { id: Date.now(), en: newEn.trim(), uz: newUz.trim(), learned: false, attempts: 0, correct: 0 };
    setWords(prev => [...prev, word]);
    setNewEn(""); setNewUz("");
    showToast("So'z qo'shildi! ✅");
  };

  const deleteWord = (id) => {
    setWords(prev => prev.filter(w => w.id !== id));
    showToast("O'chirildi 🗑️");
  };

  const toggleLearned = (id) => {
    setWords(prev => prev.map(w => w.id === id ? { ...w, learned: !w.learned } : w));
  };

  // FLASHCARD MODE
  const startFlashcard = () => {
    if (words.length === 0) return showToast("Avval so'z qo'shing!", "error");
    setCardIdx(0); setFlipped(false); setMode(MODES.FLASHCARD);
  };

  // QUIZ MODE
  const startQuiz = () => {
    if (words.length < 3) return showToast("Kamida 3 ta so'z kerak!", "error");
    generateQuiz(words);
    setMode(MODES.QUIZ);
  };

  const generateQuiz = (wordList) => {
    const shuffled = shuffle(wordList);
    const current = shuffled[0];
    const wrong = shuffle(wordList.filter(w => w.id !== current.id)).slice(0, 3);
    const options = shuffle([current, ...wrong]);
    setQuizState({ current, options, answered: null, score: 0, total: 0, queue: shuffled.slice(1) });
  };

  const answerQuiz = (word) => {
    const correct = word.id === quizState.current.id;
    const newScore = quizState.score + (correct ? 1 : 0);
    const newTotal = quizState.total + 1;
    setWords(prev => prev.map(w => w.id === quizState.current.id
      ? { ...w, attempts: w.attempts + 1, correct: w.correct + (correct ? 1 : 0) }
      : w));
    setQuizState(prev => ({ ...prev, answered: word.id, score: newScore, total: newTotal }));
    if (correct) speak(quizState.current.en);
  };

  const nextQuiz = () => {
    const { queue } = quizState;
    if (queue.length === 0) {
      showToast(`Quiz tugadi! ${quizState.score}/${quizState.total} to'g'ri 🎉`);
      setMode(MODES.STATS);
      return;
    }
    const current = queue[0];
    const wrong = shuffle(words.filter(w => w.id !== current.id)).slice(0, 3);
    const options = shuffle([current, ...wrong]);
    setQuizState(prev => ({ ...prev, current, options, answered: null, queue: queue.slice(1) }));
  };

  // TYPING MODE
  const startTyping = () => {
    if (words.length === 0) return showToast("Avval so'z qo'shing!", "error");
    const shuffled = shuffle(words);
    setTypingState({ queue: shuffled, current: shuffled[0], input: "", result: null, score: 0, total: 0 });
    setMode(MODES.TYPING);
    setTimeout(() => typingRef.current?.focus(), 100);
  };

  const checkTyping = () => {
    const { current, input, score, total, queue } = typingState;
    const correct = input.trim().toLowerCase() === current.en.toLowerCase();
    setWords(prev => prev.map(w => w.id === current.id
      ? { ...w, attempts: w.attempts + 1, correct: w.correct + (correct ? 1 : 0) }
      : w));
    setTypingState(prev => ({
      ...prev,
      result: correct ? "correct" : "wrong",
      score: score + (correct ? 1 : 0),
      total: total + 1
    }));
    if (correct) speak(current.en);
  };

  const nextTyping = () => {
    const { queue } = typingState;
    const remaining = queue.slice(1);
    if (remaining.length === 0) {
      showToast(`Yozish tugadi! ${typingState.score}/${typingState.total} to'g'ri 🎉`);
      setMode(MODES.STATS);
      return;
    }
    setTypingState(prev => ({ ...prev, current: remaining[0], queue: remaining, input: "", result: null }));
    setTimeout(() => typingRef.current?.focus(), 100);
  };

  const totalLearned = words.filter(w => w.learned).length;
  const totalAccuracy = words.reduce((a, b) => a + b.attempts, 0) > 0
    ? Math.round((words.reduce((a, b) => a + b.correct, 0) / words.reduce((a, b) => a + b.attempts, 0)) * 100)
    : 0;

  const bg = darkMode
    ? "min-h-screen bg-[#0f0f1a] text-white"
    : "min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 text-gray-900";

  const card = darkMode
    ? "bg-[#1a1a2e] border border-[#2a2a4a] rounded-2xl shadow-xl"
    : "bg-white border border-indigo-100 rounded-2xl shadow-xl";

  const inputCls = darkMode
    ? "w-full bg-[#0f0f1a] border border-[#3a3a5a] text-white rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-400 transition"
    : "w-full bg-indigo-50 border border-indigo-200 text-gray-800 rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 transition";

  const btnPrimary = "bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white px-5 py-2.5 rounded-xl font-semibold transition-all duration-150 shadow";
  const btnSecondary = darkMode
    ? "bg-[#2a2a4a] hover:bg-[#3a3a6a] text-indigo-300 px-5 py-2.5 rounded-xl font-semibold transition-all duration-150"
    : "bg-indigo-100 hover:bg-indigo-200 text-indigo-700 px-5 py-2.5 rounded-xl font-semibold transition-all duration-150";

  return (
    <div className={bg + " font-sans transition-colors duration-300"} style={{ fontFamily: "'Segoe UI', sans-serif" }}>
      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-2xl font-semibold text-white text-sm transition-all ${toast.type === "error" ? "bg-red-500" : "bg-emerald-500"}`}>
          {toast.msg}
        </div>
      )}

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: "Georgia, serif" }}>
              📚 <span className="text-indigo-600">VocabMaster</span>
            </h1>
            <p className={`text-xs mt-0.5 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
              {words.length} so'z · {totalLearned} o'rganilgan · {totalAccuracy}% aniqlik
            </p>
          </div>
          <button onClick={() => setDarkMode(d => !d)} className={btnSecondary + " text-xl px-3 py-2"}>
            {darkMode ? "☀️" : "🌙"}
          </button>
        </div>

        {/* Nav */}
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { id: MODES.ADD, label: "➕ Qo'shish" },
            { id: MODES.FLASHCARD, label: "🃏 Kartalar", action: startFlashcard },
            { id: MODES.QUIZ, label: "🎯 Quiz", action: startQuiz },
            { id: MODES.TYPING, label: "⌨️ Yozish", action: startTyping },
            { id: MODES.STATS, label: "📊 Statistika" },
          ].map(m => (
            <button key={m.id}
              onClick={() => m.action ? m.action() : setMode(m.id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-150 ${mode === m.id
                ? "bg-indigo-600 text-white shadow-md scale-105"
                : darkMode ? "bg-[#1a1a2e] text-gray-300 border border-[#2a2a4a] hover:border-indigo-500"
                  : "bg-white text-gray-600 border border-indigo-100 hover:border-indigo-400"}`}>
              {m.label}
            </button>
          ))}
        </div>

        {/* ADD MODE */}
        {mode === MODES.ADD && (
          <div className={card + " p-6"}>
            <h2 className="text-lg font-bold mb-4">Yangi so'z qo'shish</h2>
            <div className="space-y-3 mb-4">
              <input className={inputCls} placeholder="Inglizcha so'z (masalan: Apple)"
                value={newEn} onChange={e => setNewEn(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addWord()} />
              <input className={inputCls} placeholder="O'zbekcha tarjimasi (masalan: Olma)"
                value={newUz} onChange={e => setNewUz(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addWord()} />
            </div>
            <div className="flex gap-2 mb-6">
              <button onClick={addWord} className={btnPrimary}>Qo'shish</button>
              {newEn && <button onClick={() => speak(newEn)} className={btnSecondary}>🔊 Talaffuz</button>}
            </div>

            <h3 className="font-semibold mb-3 text-sm uppercase tracking-wide text-indigo-400">So'zlar ro'yxati</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {words.length === 0 && <p className="text-gray-400 text-sm text-center py-8">Hali so'z yo'q. Yuqorida qo'shing! 👆</p>}
              {words.map(w => (
                <div key={w.id} className={`flex items-center justify-between p-3 rounded-xl gap-2 ${darkMode ? "bg-[#0f0f1a]" : "bg-indigo-50"}`}>
                  <div className="flex-1 min-w-0">
                    <span className="font-semibold text-indigo-600">{w.en}</span>
                    <span className={`mx-2 ${darkMode ? "text-gray-500" : "text-gray-400"}`}>→</span>
                    <span className="text-sm">{w.uz}</span>
                    {w.attempts > 0 && (
                      <span className="ml-2 text-xs text-gray-400">{w.correct}/{w.attempts}</span>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => speak(w.en)} className="text-lg hover:scale-110 transition" title="Talaffuz">🔊</button>
                    <button onClick={() => toggleLearned(w.id)} className="text-lg hover:scale-110 transition" title="O'rganildi">
                      {w.learned ? "✅" : "⬜"}
                    </button>
                    <button onClick={() => deleteWord(w.id)} className="text-lg hover:scale-110 transition" title="O'chirish">🗑️</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FLASHCARD MODE */}
        {mode === MODES.FLASHCARD && words.length > 0 && (
          <div className={card + " p-6 text-center"}>
            <div className="text-sm text-gray-400 mb-4">{cardIdx + 1} / {words.length}</div>
            <div
              className="cursor-pointer select-none mb-6"
              onClick={() => setFlipped(f => !f)}
            >
              <div className={`relative rounded-2xl p-10 min-h-40 flex flex-col items-center justify-center transition-all duration-300 ${darkMode ? "bg-gradient-to-br from-indigo-900 to-purple-900" : "bg-gradient-to-br from-indigo-500 to-purple-600"}`}
                style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", transformStyle: "preserve-3d" }}>
                <p className="text-xs uppercase tracking-widest mb-3 text-indigo-200">
                  {flipped ? "🇺🇿 O'zbekcha" : "🇬🇧 Inglizcha"}
                </p>
                <p className="text-4xl font-bold text-white" style={{ fontFamily: "Georgia, serif" }}>
                  {flipped ? words[cardIdx].uz : words[cardIdx].en}
                </p>
                <p className="text-indigo-200 text-xs mt-3">
                  {flipped ? "" : "Bosing yoki ag'daring"}
                </p>
              </div>
            </div>
            <div className="flex justify-center gap-3 flex-wrap">
              <button onClick={() => { setCardIdx(i => Math.max(0, i - 1)); setFlipped(false); }} className={btnSecondary} disabled={cardIdx === 0}>← Oldingi</button>
              <button onClick={() => speak(words[cardIdx].en)} className={btnSecondary}>🔊 Talaffuz</button>
              <button onClick={() => toggleLearned(words[cardIdx].id)} className={btnSecondary}>
                {words[cardIdx].learned ? "✅ O'rganilgan" : "⬜ Belgilash"}
              </button>
              <button onClick={() => { setCardIdx(i => Math.min(words.length - 1, i + 1)); setFlipped(false); }} className={btnPrimary} disabled={cardIdx === words.length - 1}>Keyingi →</button>
            </div>
            <button onClick={() => { setCardIdx(0); setFlipped(false); setWords(w => shuffle(w)); showToast("Aralashtitildi 🔀"); }}
              className="mt-4 text-sm text-indigo-400 hover:text-indigo-600 underline">
              🔀 Aralashtirish
            </button>
          </div>
        )}

        {/* QUIZ MODE */}
        {mode === MODES.QUIZ && quizState && (
          <div className={card + " p-6 text-center"}>
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm text-gray-400">Savol {quizState.total + 1}</span>
              <span className="font-bold text-indigo-600">{quizState.score} ball</span>
            </div>
            <p className="text-xs uppercase tracking-wider text-indigo-400 mb-2">Bu so'zning tarjimasini tanlang:</p>
            <p className="text-4xl font-bold mb-2" style={{ fontFamily: "Georgia, serif" }}>{quizState.current.en}</p>
            <button onClick={() => speak(quizState.current.en)} className="text-indigo-400 text-sm mb-6 hover:text-indigo-600">🔊 Eshitish</button>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {quizState.options.map(opt => {
                let cls = "p-4 rounded-xl font-semibold text-sm transition-all duration-200 border-2 cursor-pointer ";
                if (!quizState.answered) {
                  cls += darkMode
                    ? "bg-[#0f0f1a] border-[#2a2a4a] hover:border-indigo-500 text-white"
                    : "bg-indigo-50 border-indigo-100 hover:border-indigo-400 text-gray-800";
                } else if (opt.id === quizState.current.id) {
                  cls += "bg-emerald-500 border-emerald-500 text-white scale-105";
                } else if (opt.id === quizState.answered && opt.id !== quizState.current.id) {
                  cls += "bg-red-500 border-red-500 text-white";
                } else {
                  cls += darkMode ? "bg-[#0f0f1a] border-[#2a2a4a] text-gray-500 opacity-50" : "bg-gray-50 border-gray-200 text-gray-400 opacity-50";
                }
                return (
                  <button key={opt.id} className={cls}
                    onClick={() => !quizState.answered && answerQuiz(opt)}>
                    {opt.uz}
                  </button>
                );
              })}
            </div>
            {quizState.answered && (
              <div className="mt-2">
                <p className={`font-bold text-lg mb-3 ${quizState.answered === quizState.current.id ? "text-emerald-500" : "text-red-400"}`}>
                  {quizState.answered === quizState.current.id ? "✅ To'g'ri!" : `❌ Noto'g'ri. To'g'risi: "${quizState.current.uz}"`}
                </p>
                <button onClick={nextQuiz} className={btnPrimary}>Keyingi →</button>
              </div>
            )}
          </div>
        )}

        {/* TYPING MODE */}
        {mode === MODES.TYPING && typingState && (
          <div className={card + " p-6 text-center"}>
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm text-gray-400">Qoldi: {typingState.queue.length}</span>
              <span className="font-bold text-indigo-600">{typingState.score} to'g'ri</span>
            </div>
            <p className="text-xs uppercase tracking-wider text-indigo-400 mb-2">O'zbekcha so'z beriladi — inglizcha yozing:</p>
            <p className="text-4xl font-bold mb-6" style={{ fontFamily: "Georgia, serif" }}>{typingState.current.uz}</p>

            {!typingState.result ? (
              <div className="space-y-3">
                <input ref={typingRef} className={inputCls + " text-center text-xl"}
                  placeholder="Inglizcha so'z..."
                  value={typingState.input}
                  onChange={e => setTypingState(p => ({ ...p, input: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && typingState.input && checkTyping()} />
                <button onClick={checkTyping} className={btnPrimary} disabled={!typingState.input}>Tekshirish ✓</button>
              </div>
            ) : (
              <div>
                <p className={`text-2xl font-bold mb-2 ${typingState.result === "correct" ? "text-emerald-500" : "text-red-400"}`}>
                  {typingState.result === "correct" ? "✅ To'g'ri!" : `❌ To'g'risi: "${typingState.current.en}"`}
                </p>
                <p className="text-gray-400 text-sm mb-4">Siz yozdingiz: {typingState.input}</p>
                <div className="flex gap-2 justify-center">
                  <button onClick={() => speak(typingState.current.en)} className={btnSecondary}>🔊 Eshitish</button>
                  <button onClick={nextTyping} className={btnPrimary}>Keyingi →</button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STATS MODE */}
        {mode === MODES.STATS && (
          <div className={card + " p-6"}>
            <h2 className="text-lg font-bold mb-4">📊 Statistika</h2>
            <div className="grid grid-cols-3 gap-3 mb-6">
              {[
                { label: "Jami so'z", value: words.length, icon: "📝" },
                { label: "O'rganilgan", value: totalLearned, icon: "✅" },
                { label: "Aniqlik", value: totalAccuracy + "%", icon: "🎯" },
              ].map(s => (
                <div key={s.label} className={`rounded-xl p-4 text-center ${darkMode ? "bg-[#0f0f1a]" : "bg-indigo-50"}`}>
                  <div className="text-2xl mb-1">{s.icon}</div>
                  <div className="text-2xl font-bold text-indigo-600">{s.value}</div>
                  <div className="text-xs text-gray-400 mt-1">{s.label}</div>
                </div>
              ))}
            </div>
            <h3 className="font-semibold text-sm uppercase tracking-wide text-indigo-400 mb-3">So'zlar natijalari</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {words.sort((a, b) => (b.attempts > 0 ? b.correct / b.attempts : 0) - (a.attempts > 0 ? a.correct / a.attempts : 0)).map(w => {
                const pct = w.attempts > 0 ? Math.round((w.correct / w.attempts) * 100) : null;
                return (
                  <div key={w.id} className={`flex items-center gap-3 p-3 rounded-xl ${darkMode ? "bg-[#0f0f1a]" : "bg-gray-50"}`}>
                    <div className="flex-1">
                      <div className="flex justify-between text-sm font-semibold">
                        <span>{w.en} <span className="text-gray-400 font-normal">→ {w.uz}</span></span>
                        <span className={pct === null ? "text-gray-400" : pct >= 70 ? "text-emerald-500" : "text-red-400"}>
                          {pct === null ? "–" : pct + "%"}
                        </span>
                      </div>
                      {w.attempts > 0 && (
                        <div className="mt-1.5 h-1.5 rounded-full bg-gray-200 overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${pct >= 70 ? "bg-emerald-500" : "bg-red-400"}`}
                            style={{ width: pct + "%" }} />
                        </div>
                      )}
                    </div>
                    {w.learned && <span>✅</span>}
                  </div>
                );
              })}
            </div>
            <button onClick={() => {
              if (confirm("Barcha statistikani tozalash?")) {
                setWords(prev => prev.map(w => ({ ...w, attempts: 0, correct: 0, learned: false })));
                showToast("Statistika tozalandi");
              }
            }} className="mt-4 text-sm text-red-400 hover:text-red-600 underline">
              🗑️ Statistikani tozalash
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
