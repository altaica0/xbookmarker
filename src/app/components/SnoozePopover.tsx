import { useEffect } from "react";
import { Clock, X } from "lucide-react";
import { addDaysIso } from "../utils/format";

interface SnoozePopoverProps {
  onSelect: (isoDate: string, label: string) => void;
  onClose: () => void;
}

const PRESETS = [
  { key: "1", label: "Tomorrow", sub: "9:00 AM", days: 1 },
  { key: "2", label: "In 3 Days", sub: "9:00 AM", days: 3 },
  { key: "3", label: "Next Week", sub: "In 7 days", days: 7 },
  { key: "4", label: "Next Month", sub: "In 30 days", days: 30 },
];

export function SnoozePopover({ onSelect, onClose }: SnoozePopoverProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      const match = PRESETS.find((p) => p.key === e.key);
      if (match) {
        e.preventDefault();
        onSelect(addDaysIso(match.days), `Snoozed until ${match.label}`);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSelect, onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <Clock className="w-4 h-4 text-amber-500" />
            <span>Snooze Until...</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2 space-y-1">
          {PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() =>
                onSelect(addDaysIso(preset.days), `Snoozed until ${preset.label}`)
              }
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors text-left cursor-pointer"
            >
              <div>
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {preset.label}
                </div>
                <div className="text-[11px] text-zinc-500">{preset.sub}</div>
              </div>
              <kbd className="kbd border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                {preset.key}
              </kbd>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
