import React, { useRef, useState } from "react";
import moment from "moment";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import Modal from "@/components/cc/Modal";
import { downloadUrl, toggleMessageReaction } from "@/lib/messageActions";
import {
  FileText,
  Download,
  SmilePlus,
  Reply as ReplyIcon,
  Forward,
  Copy,
  Trash2,
  MessageSquareReply,
} from "lucide-react";

function Highlighted({ text, query }) {
  if (!query || !text) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--cc-accent)] text-black rounded px-0.5">
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}

function Attachment({ att }) {
  const url = att.url || "";
  if (att.kind === "image" || /\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(url)) {
    return (
      <div className="mt-1.5 rounded-xl overflow-hidden border border-[var(--cc-border)] w-64 max-w-full">
        <Image src={url} alt={att.name || "image"} className="w-64 h-48" />
      </div>
    );
  }
  if (att.kind === "video" || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) {
    return (
      <video
        src={url}
        controls
        playsInline
        className="mt-1.5 rounded-xl max-h-72 max-w-full border border-[var(--cc-border)]"
      />
    );
  }
  return (
    <a
      href={url}
      download={att.name || undefined}
      target="_blank"
      rel="noreferrer"
      className="mt-1.5 flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--cc-surface)] border border-[var(--cc-border)] hover:border-[var(--cc-accent)] max-w-[16rem]"
    >
      <FileText className="w-4 h-4 text-[var(--cc-accent)] flex-shrink-0" />
      <span className="text-xs text-[var(--cc-text)] truncate flex-1">{att.name || "File"}</span>
      <Download className="w-4 h-4 text-[var(--cc-muted)] flex-shrink-0" />
    </a>
  );
}

function ActionBtn({ onClick, title, children }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={title}
      className="w-7 h-7 rounded-lg bg-[var(--cc-surface)] border border-[var(--cc-border)] text-[var(--cc-muted)] hover:text-[var(--cc-text)] flex items-center justify-center"
    >
      {children}
    </button>
  );
}

function MenuRow({ icon: Icon, label, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-[var(--cc-hover)] text-sm font-medium ${
        danger ? "text-red-400" : "text-[var(--cc-text)]"
      }`}
    >
      <Icon className="w-4 h-4" /> {label}
    </button>
  );
}

export default function MessageItem({ msg, highlight, meId, onReply, onReact, onForward, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pressRef = useRef(null);
  const isBot = msg.author_id === "condensation-bot";
  const mine = !!meId && msg.author_id === meId;
  const time = moment(msg.created_date).format("h:mm A");
  const initial = (msg.author_username || "?")[0]?.toUpperCase();
  const attachments = msg.attachments || [];
  const reactions = (msg.reactions || []).filter((r) => !msg.pending);
  const isSticker = !!msg.sticker_url;
  const replyQuote = msg.reply_to;
  const hasDownload = attachments.length > 0 || isSticker;

  // Long-press (touch only) opens the action sheet
  const startPress = (e) => {
    if (e.pointerType !== "touch" || msg.pending) return;
    pressRef.current = setTimeout(() => setMenuOpen(true), 450);
  };
  const endPress = () => pressRef.current && clearTimeout(pressRef.current);

  const copyText = () => {
    if (msg.content) navigator.clipboard?.writeText(msg.content).catch(() => {});
    setMenuOpen(false);
  };
  const downloadAll = () => {
    attachments.forEach((att) => downloadUrl(att.url, att.name));
    if (isSticker) downloadUrl(msg.sticker_url, msg.sticker_name || "sticker");
    setMenuOpen(false);
  };

  return (
    <div
      className="relative flex gap-3 px-4 py-1.5 hover:bg-[var(--cc-hover)] group"
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onPointerCancel={endPress}
    >
      <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 bg-[var(--cc-accent)] text-black flex items-center justify-center font-bold">
        {msg.author_avatar ? (
          <img src={msg.author_avatar} className="w-full h-full object-cover" alt="" />
        ) : (
          <span className="text-sm">{initial}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span
            className={`font-semibold text-sm ${isBot ? "text-[var(--cc-accent)]" : "text-[var(--cc-text)]"}`}
          >
            {msg.author_username || "Unknown"}
          </span>
          {msg.forwarded_from && (
            <span className="text-[10px] text-[var(--cc-muted)]">forwarded from @{msg.forwarded_from}</span>
          )}
          <span className="text-xs text-[var(--cc-muted)]">{time}</span>
        </div>

        {replyQuote && (
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--cc-muted)] border-l-2 border-[var(--cc-accent)] pl-2 truncate">
            <MessageSquareReply className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">
              Replying to{" "}
              <span className="text-[var(--cc-text)] font-medium">@{replyQuote.author_username}</span>
              {replyQuote.content ? `: ${replyQuote.content.slice(0, 90)}` : replyQuote.sticker_url ? ": sticker" : ""}
            </span>
          </div>
        )}

        {(msg.content || (!attachments.length && !isSticker)) && (
          <div className="text-[var(--cc-text)] text-sm whitespace-pre-wrap break-words leading-relaxed">
            <Highlighted text={msg.content} query={highlight} />
          </div>
        )}

        {isSticker && (
          <Image
            src={msg.sticker_url}
            alt={msg.sticker_name || "sticker"}
            className="mt-1 w-28 h-28"
            fittingType="fit"
          />
        )}

        {attachments.map((att, i) => (
          <Attachment key={i} att={att} />
        ))}

        {reactions.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {reactions.map((r) => {
              const on = r.user_ids?.includes(meId);
              return (
                <button
                  key={r.key}
                  onClick={() => toggleMessageReaction(msg, meId, r)}
                  disabled={msg.pending}
                  className={`flex items-center gap-1 px-1.5 h-6 rounded-full border text-sm ${
                    on
                      ? "border-[var(--cc-accent)] bg-[var(--cc-accent)]/10"
                      : "border-[var(--cc-border)] bg-[var(--cc-surface)] hover:border-[var(--cc-accent)]"
                  }`}
                >
                  {r.kind === "image" && r.url ? (
                    <Image src={r.url} alt="" className="w-4 h-4" fittingType="fit" />
                  ) : (
                    r.key
                  )}
                  <span className="text-[11px] text-[var(--cc-muted)]">{r.user_ids?.length || 0}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick actions on hover (desktop) */}
      {!msg.pending && (
        <div className="hidden md:flex absolute -top-3 right-3 z-10 gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <ActionBtn title="Add reaction" onClick={() => onReact?.(msg)}>
            <SmilePlus className="w-3.5 h-3.5" />
          </ActionBtn>
          <ActionBtn title="Reply" onClick={() => onReply?.(msg)}>
            <ReplyIcon className="w-3.5 h-3.5" />
          </ActionBtn>
          <ActionBtn title="Forward" onClick={() => onForward?.(msg)}>
            <Forward className="w-3.5 h-3.5" />
          </ActionBtn>
          {msg.content && (
            <ActionBtn title="Copy text" onClick={copyText}>
              <Copy className="w-3.5 h-3.5" />
            </ActionBtn>
          )}
          {hasDownload && (
            <ActionBtn title="Download attachments" onClick={downloadAll}>
              <Download className="w-3.5 h-3.5" />
            </ActionBtn>
          )}
          {mine && (
            <ActionBtn title="Delete message" onClick={() => onDelete?.(msg)}>
              <Trash2 className="w-3.5 h-3.5 text-red-400" />
            </ActionBtn>
          )}
        </div>
      )}

      {/* Action sheet (long-press on touch) */}
      {!msg.pending && (
        <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Message actions" maxWidth="max-w-xs">
          <div className="space-y-1">
            <MenuRow icon={SmilePlus} label="Add reaction" onClick={() => { setMenuOpen(false); onReact?.(msg); }} />
            <MenuRow icon={ReplyIcon} label="Reply" onClick={() => { setMenuOpen(false); onReply?.(msg); }} />
            <MenuRow icon={Forward} label="Forward" onClick={() => { setMenuOpen(false); onForward?.(msg); }} />
            {msg.content && <MenuRow icon={Copy} label="Copy text" onClick={copyText} />}
            {hasDownload && <MenuRow icon={Download} label="Download attachments" onClick={downloadAll} />}
            {mine && (
              <MenuRow icon={Trash2} label="Delete message" danger onClick={() => { setMenuOpen(false); onDelete?.(msg); }} />
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}