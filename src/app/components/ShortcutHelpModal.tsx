import { useEffect } from "react";
import { Keyboard, X } from "lucide-react";

interface ShortcutHelpModalProps {
  onClose: () => void;
}

const SHORTCUTS = [
  { key: "E", desc: "Mark Done & clear from queue" },
  { key: "F", desc: "Attach to project & pick tag" },
  { key: "R", desc: "Save to References" },
  { key: "S", desc: "Snooze (then press 1–4 for preset)" },
  { key: "X", desc: "Discard from queue" },
  { key: "A / D", desc: "Previous / Next item (← / → also work)" },
  { key: "W", desc: "Open post on X" },
  { key: "C", desc: "Focus note field" },
  { key: "Z", desc: "Undo last action" },
  { key: "Q", desc: "Quick search (Ctrl+K or /)" },
  { key: "?", desc: "Toggle keyboard shortcuts" },
];

export function ShortcutHelpModal({ onClose }: ShortcutHelpModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <Keyboard className="w-4 h-4 text-blue-500" />
            <span>Keyboard Shortcuts</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-[70vh] overflow-y-auto">
          {SHORTCUTS.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 py-1.5 text-xs"
            >
              <span className="text-zinc-600 dark:text-zinc-300">{item.desc}</span>
              <kbd className="kbd shrink-0 border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
