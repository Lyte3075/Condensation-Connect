import React, { useState, useEffect } from "react";
import Modal from "@/components/cc/Modal";

export default function CreateServerModal({ open, onClose, onCreate, onJoinInvite }) {
  const [tab, setTab] = useState("create");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [invite, setInvite] = useState("");
  const [joinErr, setJoinErr] = useState("");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (open) {
      setTab("create");
      setName("");
      setIcon("");
      setDescription("");
      setIsPublic(false);
      setInvite("");
      setJoinErr("");
    }
  }, [open]);

  const create = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreate(name.trim(), icon, isPublic, description.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const join = async () => {
    if (!invite.trim() || joining) return;
    setJoining(true);
    setJoinErr("");
    try {
      await onJoinInvite(invite);
      onClose();
    } catch (e) {
      setJoinErr(e?.message || "Couldn't join with that invite.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a server"
      subtitle="Create your own or join with an invite."
      maxWidth="max-w-md"
    >
      <div className="flex gap-2 mb-4">
        {[
          { id: "create", label: "Create" },
          { id: "join", label: "Join with invite" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium ${
              tab === t.id ? "bg-[var(--cc-accent)] text-black" : "bg-[var(--cc-input)] text-[var(--cc-muted)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "create" ? (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1.5">
              Server Name
            </label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My awesome server"
              className="w-full h-10 px-3 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)] text-[var(--cc-text)] text-base md:text-sm outline-none focus:border-[var(--cc-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1.5">
              Icon URL (optional)
            </label>
            <input
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              placeholder="https://…"
              className="w-full h-10 px-3 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)] text-[var(--cc-text)] text-base md:text-sm outline-none focus:border-[var(--cc-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1.5">
              Description (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={200}
              placeholder="What's this server about?"
              className="w-full px-3 py-2 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)] text-[var(--cc-text)] text-base md:text-sm outline-none focus:border-[var(--cc-accent)] resize-none"
            />
          </div>
          <button
            onClick={() => setIsPublic((v) => !v)}
            className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--cc-border)] text-left hover:bg-[var(--cc-hover)]"
          >
            <span
              className={`w-10 h-6 rounded-full flex items-center px-1 transition-colors shrink-0 ${
                isPublic ? "bg-[var(--cc-accent)]" : "bg-[var(--cc-border)]"
              }`}
            >
              <span className={`w-4 h-4 rounded-full bg-white transition-transform ${isPublic ? "translate-x-4" : ""}`} />
            </span>
            <span>
              <span className="block text-sm font-medium">Public server</span>
              <span className="block text-xs text-[var(--cc-muted)] mt-0.5">
                List this server in discovery so anyone can browse and join it.
              </span>
            </span>
          </button>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-[var(--cc-muted)] hover:text-[var(--cc-text)]">
              Cancel
            </button>
            <button
              onClick={create}
              disabled={saving || !name.trim()}
              className="px-5 py-2 rounded-lg bg-[var(--cc-accent)] text-black font-medium text-sm disabled:opacity-60"
            >
              {saving ? "Creating…" : "Create"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-[var(--cc-muted)]">Paste an invite link or code from a friend.</p>
          <input
            autoFocus
            value={invite}
            onChange={(e) => setInvite(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && join()}
            placeholder="https://…/invite/ABCD1234 or ABCD1234"
            className="w-full h-10 px-3 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)] text-[var(--cc-text)] text-base md:text-sm outline-none focus:border-[var(--cc-accent)]"
          />
          {joinErr && <div className="text-sm text-red-400">{joinErr}</div>}
          <button
            onClick={join}
            disabled={!invite.trim() || joining}
            className="w-full py-2.5 rounded-lg bg-[var(--cc-accent)] text-black font-medium text-sm disabled:opacity-60"
          >
            {joining ? "Joining…" : "Join server"}
          </button>
        </div>
      )}
    </Modal>
  );
}