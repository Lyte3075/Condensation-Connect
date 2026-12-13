import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useAppearance } from "@/lib/useAppearance";
import { getMyProfile, createNotification } from "@/lib/ccUtils";
import PageShell from "@/components/cc/PageShell";
import { Users, AlertTriangle } from "lucide-react";

// Landing page for /invite/:CODE — shows the server and joins it.
export default function InvitePage() {
  const { code } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [server, setServer] = useState(undefined);
  const [joining, setJoining] = useState(false);
  useAppearance(profile);

  useEffect(() => {
    if (!user) return;
    getMyProfile(user).then(setProfile);
    base44.entities.Server
      .filter({ invite_code: (code || "").trim().toUpperCase() }, "-created_date", 1)
      .then((r) => setServer(r[0] || null))
      .catch(() => setServer(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, code]);

  if (!user || server === undefined) {
    return (
      <PageShell title="Server invite">
        <div className="flex items-center justify-center py-16">
          <div className="w-7 h-7 border-4 border-[var(--cc-border)] border-t-[var(--cc-accent)] rounded-full animate-spin" />
        </div>
      </PageShell>
    );
  }

  if (!server) {
    return (
      <PageShell title="Server invite">
        <div className="text-center py-16">
          <AlertTriangle className="w-10 h-10 text-[var(--cc-muted)] mx-auto mb-3" />
          <p className="text-sm text-[var(--cc-muted)]">This invite link is invalid or expired.</p>
          <Link
            to="/server-discovery"
            className="inline-block mt-4 px-4 py-2 rounded-lg bg-[var(--cc-accent)] text-black text-sm font-medium"
          >
            Browse servers
          </Link>
        </div>
      </PageShell>
    );
  }

  const joined = (server.member_ids || []).includes(user.id) || server.owner_id === user.id;

  const join = async () => {
    if (joining) return;
    setJoining(true);
    try {
      if (!joined) {
        await base44.entities.Server.update(server.id, {
          member_ids: [...new Set([...(server.member_ids || []), user.id])],
        });
        await createNotification({
          user_id: server.owner_id,
          type: "server_alert",
          actor_username: profile?.username || "Someone",
          title: "New server member",
          body: `@${profile?.username || "Someone"} joined ${server.name}`,
          server_id: server.id,
        });
      }
      navigate(`/channels/${server.id}`);
    } finally {
      setJoining(false);
    }
  };

  return (
    <PageShell title="Server invite" subtitle="You've been invited to join a server">
      <div className="rounded-2xl bg-[var(--cc-surface)] border border-[var(--cc-border)] p-6 text-center">
        {server.icon_url ? (
          <img src={server.icon_url} alt="" className="w-20 h-20 rounded-2xl object-cover mx-auto" />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-[var(--cc-accent)] text-black font-bold flex items-center justify-center text-2xl mx-auto">
            {(server.name || "S").slice(0, 2).toUpperCase()}
          </div>
        )}
        <h2 className="text-lg font-bold text-[var(--cc-text)] mt-4">{server.name}</h2>
        {server.description && <p className="text-sm text-[var(--cc-muted)] mt-1">{server.description}</p>}
        <div className="flex items-center justify-center gap-1 text-xs text-[var(--cc-muted)] mt-2">
          <Users className="w-3.5 h-3.5" />
          {(server.member_ids?.length || 1)} member{(server.member_ids?.length || 1) === 1 ? "" : "s"}
        </div>
        {(server.tags || []).length > 0 && (
          <div className="flex flex-wrap gap-1 justify-center mt-3">
            {server.tags.map((t) => (
              <span
                key={t}
                className="px-2 py-0.5 rounded-full bg-[var(--cc-input)] border border-[var(--cc-border)] text-[10px] text-[var(--cc-muted)]"
              >
                #{t}
              </span>
            ))}
          </div>
        )}
        <button
          onClick={join}
          disabled={joining}
          className="mt-5 w-full py-2.5 rounded-lg bg-[var(--cc-accent)] text-black font-medium text-sm disabled:opacity-60"
        >
          {joining ? "…" : joined ? "Open server" : "Join server"}
        </button>
      </div>
    </PageShell>
  );
}