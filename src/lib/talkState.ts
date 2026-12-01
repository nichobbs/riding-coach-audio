/** Shared talk state, published by the coach as LiveKit participant attributes (all strings). */
export type TalkState = {
  to: "all" | string[];
  group: boolean;
  windowSec: number;
  noReply: string[];
  open: string[];
};

const DEFAULT_WINDOW_SEC = 5;

export function defaultTalkState(): TalkState {
  return { to: "all", group: false, windowSec: DEFAULT_WINDOW_SEC, noReply: [], open: [] };
}

const list = (v: string | undefined) => (v ? v.split(",").filter(Boolean) : []);

export function encodeState(s: TalkState): Record<string, string> {
  return {
    to: s.to === "all" ? "all" : s.to.join(","),
    group: s.group ? "1" : "0",
    win: String(s.windowSec),
    noreply: s.noReply.join(","),
    open: s.open.join(","),
  };
}

export function decodeState(attrs: Record<string, string | undefined>): TalkState {
  const win = Number.parseInt(attrs.win ?? "", 10);
  return {
    to: attrs.to === undefined || attrs.to === "all" ? "all" : list(attrs.to),
    group: attrs.group === "1",
    windowSec: Number.isFinite(win) && win >= 1 && win <= 60 ? win : DEFAULT_WINDOW_SEC,
    noReply: list(attrs.noreply),
    open: list(attrs.open),
  };
}

export function isAddressed(s: TalkState, id: string): boolean {
  return s.group || s.to === "all" || s.to.includes(id);
}

export function riderMicMode(s: TalkState, id: string): "open" | "reply-window" | "off" {
  if (s.group || s.open.includes(id)) return "open";
  return s.noReply.includes(id) ? "off" : "reply-window";
}

export function coachTrackPermissions(s: TalkState): { all: boolean; allowed: string[] } {
  if (s.group || s.to === "all") return { all: true, allowed: [] };
  return { all: false, allowed: s.to };
}

export function riderTrackPermissions(s: TalkState, coachIds: string[]): { all: boolean; allowed: string[] } {
  return s.group ? { all: true, allowed: [] } : { all: false, allowed: coachIds };
}
