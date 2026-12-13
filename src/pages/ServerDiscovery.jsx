import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useAppearance } from "@/lib/useAppearance";
import { getMyProfile, createNotification } from "@/lib/ccUtils";
import PageShell from "@/components/cc/PageShell";
import { Search, Globe, Users } from "lucide-react";

const TABS = [
  { id: "recommended", label: "Recommended Servers" },
  { id: "trending", label: "Trending Servers" },
  { id: "popular", label: "Most People" },
  { id: "friends", label: "Servers My Friends Are In" },
];

export default function ServerDiscovery() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [servers, setServers] = useState(null);
  const [trendCounts, setTrendCounts] = useState({});
  const [friendIds, setFriendIds] = useState(new Set());
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("recommended");
  const [busyId, setBusyId] = useState(null);
  useAppearance(profile);

  const refresh = useCallback(async () => {
    const [all, friendships, msgs, channels] = await Promise.all([
      base44.entities.Server.filter({ is_public: true }, "-created_date", 200),
      base44.entities.Friendship.list("-created_date", 500),
      base44.entities.Message.list("-created_date", 100).catch(() => []),
      base44.entities.Channel.list("-created_date", 500).catch(() => []),
    ]);
    setServers(all);
    const uid = user?.id;
    setFriendIds(
      new Set(
        friendships
          .filter((f) => f.status === "accepted")
          .flatMap((f) => [f.from_user_id, f.to_user_id])
          .filter((id) => id && id !== uid)
      )
    );
    const chServer = new Map(channels.map((c) => [c.id, c.server_id]));
    const counts = {};
    msgs.forEach((m) => {
      const sid = chServer.get(m.channel_id);
      if (sid) counts[sid] = (counts[sid] || 0) + 1;
    });
    setTrendCounts(counts);
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    getMyProfile(user).then(setProfile);
    refresh();
    const unsub = base44.entities.Server.subscribe(() => refresh());
    return () => unsub && unsub();
  }, [user, refresh]);

  const join = async (s) => {
    setBusyId(s.id);
    try {
      await base44.entities.Server.update(s.id, {
        member_ids: [...new Set([...(s.member_ids || []), user.id])],
      });
      if (s.owner_id && s.owner_id !== user.id) {
        await createNotification({
          user_id: s.owner_id,
          type: "server_alert",
          actor_username: profile?.username || "Someone",
          title: "New server member",
          body: `@${profile?.username || "Someone"} joined ${s.name}`,
          server_id: s.id,
        });
      }
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const leave = async (s) => {
    setBusyId(s.id);
    try {
      await base44.entities.Server.update(s.id, {
        member_ids: (s.member_ids || []).filter((id) => id !== user.id),
      });
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const q = query.trim().toLowerCase();
  const match = (s) =>
    !q ||
    s.name.toLowerCase().includes(q) ||
    (s.description || "").toLowerCase().includes(q) ||
    (s.tags || []).some((t) => t.toLowerCase().includes(q));

  const byMembers = (list) =>
    [...list].sort((a, b) => (b.member_ids?.length || 1) - (a.member_ids?.length || 1));

  let shown = [];
  if (servers) {
    if (tab === "recommended") shown = byMembers(servers.filter((s) => !s.member_ids?.includes(user.id)));
    else if (tab === "trending")
      shown = [...servers].sort((a, b) => (trendCounts[b.id] || 0) - (trendCounts[a.id] || 0));
    else if (tab === "popular") shown = byMembers(servers);
    else shown = servers.filter((s) => (s.member_ids || []).some((id) => friendIds.has(id)));
    shown = shown.filter(match).slice(0, 50);
  }

  const emptyText =
    tab === "recommended"
      ? "No public servers to recommend yet — join or create one!"
      : tab === "trending"
        ? "No trending activity yet."
        : tab === "popular"
          ? "No public servers yet. Create one and check “Public server” to list it here."
          : "None of your friends are in public servers yet.";

  return (
    <PageShell title="Server discovery" subtitle="Browse public servers">
      <div className="flex items-center gap-2 bg-[var(--cc-input)] rounded-xl px-3 py-2 border border-[var(--cc-border)] focus-within:border-[var(--cc-accent)] mb-3">
        <Search className="w-4 h-4 text-[var(--cc-muted)] shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search servers by name or tag"
          className="flex-1 bg-transparent outline-none text-base md:text-sm text-[var(--cc-text)] placeholder-[var(--cc-muted)]"
        />
      </div>

      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
              tab === t.id
                ? "bg-[var(--cc-accent)] text-black"
                : "bg-[var(--cc-input)] text-[var(--cc-muted)] border border-[var(--cc-border)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {servers === null ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-7 h-7 border-4 border-[var(--cc-border)] border-t-[var(--cc-accent)] rounded-full animate-spin" />
        </div>
      ) : shown.length === 0 ? (
        <div className="text-center py-16">
          <Globe className="w-10 h-10 text-[var(--cc-muted)] mx-auto mb-3" />
          <p className="text-sm text-[var(--cc-muted)]">{q ? "No servers match your search." : emptyText}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((s) => {
            const joined = s.member_ids?.includes(user.id);
            return (
              <div
                key={s.id}
                className="rounded-2xl bg-[var(--cc-surface)] border border-[var(--cc-border)] p-4 flex items-center gap-3"
              >
                {s.icon_url ? (
                  <img src={s.icon_url} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[var(--cc-accent)] text-black font-bold flex items-center justify-center shrink-0">
                    {(s.name || "S").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{s.name}</div>
                  {s.description && (
                    <p className="text-xs text-[var(--cc-muted)] line-clamp-2">{s.description}</p>
                  )}
                  {(s.tags || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {s.tags.slice(0, 5).map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded-full bg-[var(--cc-input)] border border-[var(--cc-border)] text-[10px] text-[var(--cc-muted)]"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-1 text-xs text-[var(--cc-muted)] mt-1">
                    <Users className="w-3 h-3" />
                    {(s.member_ids?.length || 1)} member{(s.member_ids?.length || 1) === 1 ? "" : "s"}
                  </div>
                </div>
                <button
                  onClick={() => (joined ? leave(s) : join(s))}
                  disabled={busyId === s.id}
                  className={`px-4 py-2 rounded-lg text-sm font-medium shrink-0 disabled:opacity-60 ${
                    joined
                      ? "bg-[var(--cc-surface)] border border-[var(--cc-border)] text-[var(--cc-muted)]"
                      : "bg-[var(--cc-accent)] text-black"
                  }`}
                >
                  {busyId === s.id ? "…" : joined ? "Leave" : "Join"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}