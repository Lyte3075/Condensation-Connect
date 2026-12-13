import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import Modal from "@/components/cc/Modal";
import { Search, UserPlus, Check, Loader2 } from "lucide-react";

// Search people by (partial) username / display name, then send a friend request.
export default function AddFriendModal({ open, onClose, onSend, friends = [], pending = [], currentUserId }) {
  const [username, setUsername] = useState("");
  const [profiles, setProfiles] = useState(null);
  const [sentTo, setSentTo] = useState([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!open) return;
    setUsername("");
    setSentTo([]);
    setError("");
    setProfiles(null);
    base44.entities.Profile.list("-created_date", 200).then(setProfiles).catch(() => setProfiles([]));
  }, [open]);

  const knownIds = new Set([
    currentUserId,
    ...friends.flatMap((f) => [f.from_user_id, f.to_user_id]),
    ...pending.flatMap((f) => [f.from_user_id, f.to_user_id]),
  ]);
  const q = username.trim().toLowerCase();
  const pool = (profiles || []).filter((p) => !knownIds.has(p.user_id));
  const results = (
    q
      ? pool.filter(
          (p) =>
            (p.username || "").toLowerCase().includes(q) ||
            (p.display_name || "").toLowerCase().includes(q)
        )
      : pool.slice(0, 6)
  ).slice(0, 8);

  const request = async (p) => {
    setBusyId(p.id);
    setError("");
    try {
      await onSend(p.username);
      setSentTo((prev) => [...prev, p.user_id]);
    } catch (e) {
      setError(e?.message || "Failed to send request");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a friend"
      subtitle="Search for people by username or display name."
      maxWidth="max-w-md"
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-3 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)] focus-within:border-[var(--cc-accent)]">
          <Search className="w-4 h-4 text-[var(--cc-muted)]" />
          <input
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Start typing a username…"
            className="flex-1 h-10 bg-transparent outline-none text-[var(--cc-text)] placeholder-[var(--cc-muted)] text-base md:text-sm"
          />
          {profiles === null && <Loader2 className="w-4 h-4 text-[var(--cc-muted)] animate-spin" />}
        </div>

        {error && <div className="text-sm text-red-400">{error}</div>}

        {profiles !== null && (
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {results.length === 0 && (
              <p className="text-sm text-[var(--cc-muted)] text-center py-4">
                {q ? `No one found for “${username.trim()}”.` : "No suggestions right now — search for a username."}
              </p>
            )}
            {results.map((p) => {
              const sent = sentTo.includes(p.user_id);
              return (
                <div key={p.id} className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-[var(--cc-hover)]">
                  <div className="w-9 h-9 rounded-full bg-[var(--cc-accent)] text-black flex items-center justify-center text-sm font-bold overflow-hidden flex-shrink-0">
                    {p.avatar_url ? (
                      <img src={p.avatar_url} className="w-full h-full object-cover" alt="" />
                    ) : (
                      (p.username || "?")[0]?.toUpperCase()
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-[var(--cc-text)] truncate">@{p.username}</div>
                    {p.display_name && p.display_name !== p.username && (
                      <div className="text-xs text-[var(--cc-muted)] truncate">{p.display_name}</div>
                    )}
                  </div>
                  {sent ? (
                    <span className="flex items-center gap-1 text-xs text-[var(--cc-accent)] font-medium flex-shrink-0">
                      <Check className="w-4 h-4" /> Requested
                    </span>
                  ) : (
                    <button
                      onClick={() => request(p)}
                      disabled={busyId === p.id}
                      className="px-3 py-1.5 rounded-lg bg-[var(--cc-accent)] text-black text-xs font-medium flex items-center gap-1 disabled:opacity-60 flex-shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> {busyId === p.id ? "…" : "Add friend"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}