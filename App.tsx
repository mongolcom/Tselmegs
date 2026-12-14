import { useCallback, useEffect, useState } from "react";
import Intro from "./components/Intro";
import FlowerGarden from "./scenes/FlowerGarden";
import HeartParticles from "./scenes/HeartParticles";
import ChristmasTree from "./scenes/ChristmasTree";
import CodeRain from "./scenes/CodeRain";
import CodeLetter from "./scenes/CodeLetter";
import { cn } from "./utils/cn";

const SCENES = [
  { id: "garden", label: "Flowers", icon: "🌸", Comp: FlowerGarden },
  { id: "heart", label: "Heart", icon: "💖", Comp: HeartParticles },
  { id: "tree", label: "Tree", icon: "🎄", Comp: ChristmasTree },
  { id: "rain", label: "Matrix", icon: "💻", Comp: CodeRain },
  { id: "letter", label: "Letter", icon: "💌", Comp: CodeLetter },
] as const;

type Phase = "intro" | "leaving" | "main";

export default function App() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);

  const open = useCallback(() => {
    setPhase("leaving");
    window.setTimeout(() => setPhase("main"), 750);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === "intro") return;
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % SCENES.length);
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + SCENES.length) % SCENES.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const Active = SCENES[index].Comp;

  return (
    <div className="fixed inset-0 overflow-hidden bg-night">
      {phase !== "intro" && (
        <>
          <div key={SCENES[index].id} className="scene-enter absolute inset-0">
            <Active />
          </div>

          <nav className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1.5 shadow-2xl shadow-black/50">
              {SCENES.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setIndex(i)}
                  aria-label={s.label}
                  className={cn(
                    "flex flex-col items-center rounded-full px-3.5 py-1.5 transition-all duration-300 sm:flex-row sm:gap-2 sm:px-4",
                    i === index
                      ? "bg-gradient-to-r from-pink-500/80 to-violet-500/80 text-white shadow-lg shadow-pink-500/30"
                      : "text-purple-100/70 hover:bg-white/10",
                  )}
                >
                  <span className="text-lg leading-none">{s.icon}</span>
                  <span className="mt-0.5 font-mono text-[9px] leading-none tracking-wide sm:mt-0 sm:text-xs">{s.label}</span>
                </button>
              ))}
            </div>
          </nav>
        </>
      )}

      {phase !== "main" && <Intro onOpen={open} leaving={phase === "leaving"} />}
    </div>
  );
}
