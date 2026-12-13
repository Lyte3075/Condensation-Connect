import React, { useEffect, useState } from "react";
import Modal from "@/components/cc/Modal";
import { Check, Pencil, Trash2 } from "lucide-react";

// Create / edit / delete sidebar folders that group servers together.
export default function ServerFolderModal({ open, onClose, folders, servers, onSaveFolders }) {
  const [editing, setEditing] = useState(null); // null | { id?, name, server_ids }

  useEffect(() => {
    if (open) setEditing(null);
  }, [open]);

  const save = () => {
    if (!editing?.name.trim()) return;
    const name = editing.name.trim();
    const next = editing.id
      ? folders.map((f) => (f.id === editing.id ? { ...f, name, server_ids: editing.server_ids } : f))
      : [...folders, { id: crypto.randomUUID(), name, server_ids: editing.server_ids }];
    onSaveFolders(next);
    setEditing(null);
  };

  const remove = (id) => {
    onSaveFolders(folders.filter((f) => f.id !== id));
    setEditing(null);
  };

  const toggle = (sid) =>
    setEditing((prev) => ({
      ...prev,
      server_ids: prev.server_ids.includes(sid)
        ? prev.server_ids.filter((x) => x !== sid)
        : [...prev.server_ids, sid],
    }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Server folders"
      subtitle="Group servers into folders in your sidebar."
      maxWidth="max-w-sm"
    >
      {editing ? (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1.5">
              Folder name
            </label>
            <input
              autoFocus
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)] text-[var(--cc-text)] text-base md:text-sm outline-none focus:border-[var(--cc-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1.5">
              Servers in this folder
            </label>
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {servers.map((s) => {
                const on = editing.server_ids.includes(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => toggle(s.id)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[var(--cc-hover)] text-left"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 ${
                        on ? "bg-[var(--cc-accent)] border-[var(--cc-accent)]" : "border-[var(--cc-border)]"
                      }`}
                    >
                      {on && <Check className="w-3 h-3 text-black" />}
                    </span>
                    <span className="text-sm text-[var(--cc-text)] truncate">{s.name}</span>
                  </button>
                );
              })}
              {servers.length === 0 && (
                <p className="text-xs text-[var(--cc-muted)]">Join or create servers first.</p>
              )}
            </div>
            <p className="text-[11px] text-[var(--cc-muted)] mt-2">
              You can also drag servers onto a folder in the sidebar.
            </p>
          </div>
          <div className="flex items-center justify-between">
            {editing.id ? (
              <button
                onClick={() => remove(editing.id)}
                className="px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg text-sm text-[var(--cc-muted)] hover:text-[var(--cc-text)]"
              >
                Cancel
              </button>
              <button
                onClick={save}
                disabled={!editing.name.trim()}
                className="px-4 py-2 rounded-lg bg-[var(--cc-accent)] text-black text-sm font-medium disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {folders.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)]"
            >
              <span className="text-sm text-[var(--cc-text)] flex-1 truncate">{f.name}</span>
              <span className="text-xs text-[var(--cc-muted)] whitespace-nowrap">
                {(f.server_ids || []).length} server{(f.server_ids || []).length === 1 ? "" : "s"}
              </span>
              <button
                onClick={() => setEditing({ ...f, server_ids: [...(f.server_ids || [])] })}
                title="Edit folder"
                className="p-1.5 rounded-lg text-[var(--cc-muted)] hover:text-[var(--cc-text)] hover:bg-[var(--cc-hover)]"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={() => remove(f.id)}
                title="Delete folder"
                className="p-1.5 rounded-lg text-[var(--cc-muted)] hover:text-red-400 hover:bg-[var(--cc-hover)]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {folders.length === 0 && (
            <p className="text-sm text-[var(--cc-muted)] text-center py-4">No folders yet.</p>
          )}
          <button
            onClick={() => setEditing({ name: "", server_ids: [] })}
            className="w-full py-2.5 rounded-lg bg-[var(--cc-accent)] text-black text-sm font-medium"
          >
            New folder
          </button>
        </div>
      )}
    </Modal>
  );
}