import { useEffect, useMemo, useRef, useState } from "react";
import { Check, FolderPlus, Plus, Search, X } from "lucide-react";
import type {
  Bookmark,
  Project,
  ProjectColorKey,
  ProjectLane,
} from "../../types/models";
import {
  PROJECT_COLORS,
  PROJECT_COLOR_KEYS,
  PROJECT_LANES,
} from "../utils/format";

interface ProjectPickerModalProps {
  bookmark: Bookmark;
  projects: Project[];
  onClose: () => void;
  onConfirm: (
    projectIds: string[],
    lane: ProjectLane,
    clearFromInbox: boolean
  ) => void;
  onCreateProject: (input: {
    name: string;
    description: string;
    color: ProjectColorKey;
  }) => Promise<Project>;
}

export function ProjectPickerModal({
  bookmark,
  projects,
  onClose,
  onConfirm,
  onCreateProject,
}: ProjectPickerModalProps) {
  const activeProjects = useMemo(
    () => projects.filter((p) => !p.archived),
    [projects]
  );

  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(bookmark.projectIds);
  const [lane, setLane] = useState<ProjectLane>(
    bookmark.projectLane ?? "to-try"
  );
  const [clearFromInbox, setClearFromInbox] = useState(
    bookmark.status === "inbox"
  );
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [creating, setCreating] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeProjects;
    return activeProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [activeProjects, query]);

  const exactMatchExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeProjects.some((p) => p.name.toLowerCase() === q);
  }, [activeProjects, query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  const toggleProject = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleQuickCreate = async () => {
    const name = query.trim();
    if (!name || creating) return;
    setCreating(true);
    try {
      const color =
        PROJECT_COLOR_KEYS[activeProjects.length % PROJECT_COLOR_KEYS.length];
      const created = await onCreateProject({
        name,
        description: "",
        color,
      });
      setSelectedIds((prev) => [...prev, created.id]);
      setQuery("");
    } finally {
      setCreating(false);
    }
  };

  const handleSave = () => {
    onConfirm(selectedIds, lane, clearFromInbox);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlightIdx((i) =>
              filtered.length === 0 ? 0 : (i + 1) % filtered.length
            );
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlightIdx((i) =>
              filtered.length === 0
                ? 0
                : (i - 1 + filtered.length) % filtered.length
            );
          } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleSave();
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (filtered[highlightIdx]) {
              const target = filtered[highlightIdx];
              const nextIds = selectedIds.includes(target.id)
                ? selectedIds.filter((x) => x !== target.id)
                : [...selectedIds, target.id];
              // Quick single-hit flow: if selecting first project from queue or references, confirm immediately
              if (
                (bookmark.status === "inbox" ||
                  bookmark.status === "reference") &&
                selectedIds.length === 0 &&
                nextIds.length === 1
              ) {
                onConfirm(nextIds, lane, clearFromInbox);
                onClose();
              } else {
                setSelectedIds(nextIds);
              }
            } else if (query.trim() && !exactMatchExists) {
              void handleQuickCreate();
            }
          }
        }}
        className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <FolderPlus className="w-4 h-4 text-blue-500" />
            <span>
              {bookmark.status === "reference"
                ? "Move to Project"
                : "Attach to Project"}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center gap-2">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search or type a new project name..."
            className="w-full bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
        </div>

        {/* Project List */}
        <div className="max-h-56 overflow-y-auto p-2 space-y-0.5">
          {filtered.map((project, idx) => {
            const checked = selectedIds.includes(project.id);
            const highlighted = idx === highlightIdx;
            const palette =
              PROJECT_COLORS[project.color] ?? PROJECT_COLORS.blue;
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => toggleProject(project.id)}
                onMouseEnter={() => setHighlightIdx(idx)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                  highlighted
                    ? "bg-zinc-100 dark:bg-zinc-800/90"
                    : "hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${palette.dot}`}
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {project.name}
                    </div>
                    {project.description && (
                      <div className="text-[11px] text-zinc-500 truncate">
                        {project.description}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                    checked
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "border-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  {checked && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })}

          {query.trim() && !exactMatchExists && (
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleQuickCreate()}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create project "{query.trim()}"</span>
            </button>
          )}

          {filtered.length === 0 && !query.trim() && (
            <div className="px-3 py-6 text-center text-xs text-zinc-500">
              No projects yet. Type a name above to create one.
            </div>
          )}
        </div>

        {/* Tag Picker */}
        <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/40">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
            Tag inside project
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {PROJECT_LANES.map((item) => {
              const active = lane === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setLane(item.key)}
                  className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white border-blue-600"
                      : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          {bookmark.status === "inbox" ? (
            <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={clearFromInbox}
                onChange={(e) => setClearFromInbox(e.target.checked)}
                className="rounded border-zinc-400 accent-blue-600"
              />
              <span>Clear from queue</span>
            </label>
          ) : (
            <span className="text-[11px] text-zinc-500">
              Ctrl+Enter to save
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-sm cursor-pointer"
            >
              Save ({selectedIds.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
