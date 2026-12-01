import { startGatedMic, type GatedMic } from "../audio/gatedMic";
import { getCoachId } from "../lib/coachIdentity";
import { joinTarget } from "../lib/landing";
import { connectToRoom, fetchToken, RoomEvent, Track } from "../lib/livekit";
import type { JoinParams } from "../lib/joinParams";
import { coachTrackPermissions, encodeState, type TalkState } from "../lib/talkState";
import type { RemoteParticipant, Room } from "livekit-client";

function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function toggle(label: string, checked: boolean, onChange: (v: boolean) => void, id?: string): HTMLLabelElement {
  const l = document.createElement("label");
  l.className = "switch";
  const i = document.createElement("input");
  i.type = "checkbox";
  i.checked = checked;
  if (id) i.id = id;
  i.addEventListener("change", () => onChange(i.checked));
  const track = Object.assign(document.createElement("span"), { className: "track" });
  l.append(i, track, label);
  return l;
}

export function mountCoach(root: HTMLElement, params: JoinParams) {
  root.innerHTML = `
    <main class="stack">
      <header class="stack-sm">
        <h1>You're coaching</h1>
        <p class="muted" id="who"></p>
        <div class="boards" id="boards" aria-label="Lesson code" style="max-width:15rem"></div>
      </header>

      <div class="onair">
        <div class="row between">
          <span class="chip" id="chip">Not live</span>
          <button class="btn quiet inline" id="mute" style="min-height:44px">Mute</button>
        </div>
        <div class="meter" id="meter" aria-hidden="true"><span></span></div>
      </div>

      <p class="notice" id="note" role="status"></p>
      <button class="btn" id="toggle">Start lesson</button>

      <section id="controls" class="stack" hidden>
        <div class="card stack">
          <div class="row between">
            <h2>Who hears you</h2>
            <button class="btn quiet inline" id="all" style="min-height:44px">Everyone</button>
          </div>
          <ul class="riders" id="riders"></ul>
        </div>

        <div class="card stack">
          <h2>Lesson settings</h2>
          <div id="group-slot"></div>
          <div class="row between">
            <span><strong>Reply window</strong><br><span class="muted small">How long a rider can answer after you speak</span></span>
            <div class="stepper">
              <button id="win-down" aria-label="Shorter reply window">&minus;</button>
              <output id="win-out">5 s</output>
              <button id="win-up" aria-label="Longer reply window">+</button>
            </div>
          </div>
        </div>

        <details class="card">
          <summary>Voice detection</summary>
          <div class="stack" style="padding-top:.5rem">
            <label class="field">Sensitivity
              <input id="sens" type="range" min="0.1" max="0.9" step="0.05" value="0.5">
            </label>
            <p class="muted small">Raise it if the first words of an instruction are missed. Lower it in wind or noisy arenas.</p>
          </div>
        </details>
      </section>

      <footer class="stack-sm">
        <button class="btn quiet" id="switch">Switch to rider</button>
        <a id="rider-link" href="#" hidden>Join as a rider instead</a>
      </footer>
    </main>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  $("who").textContent = params.name;
  $("boards").replaceChildren(
    ...[...params.code].map((ch) => Object.assign(document.createElement("span"), { className: "board", textContent: ch })),
  );
  const chip = (kind: "off" | "wait" | "live" | "air", text: string) => {
    $("chip").className = "chip " + (kind === "off" ? "" : kind);
    $("chip").textContent = text;
    $("meter").classList.toggle("air", kind === "air");
  };
  const note = (s: string) => ($("note").textContent = s);

  let room: Room | null = null;
  let mic: GatedMic | null = null;
  let muted = false;
  let threshold = 0.5;
  let windowSec = 5;
  let everyone = true;
  const selected = new Set<string>();
  const noReply = new Set<string>();
  const openMic = new Set<string>();
  const audioEls: HTMLMediaElement[] = [];

  const riders = (): RemoteParticipant[] =>
    room ? [...room.remoteParticipants.values()].filter((p) => p.identity.startsWith("rider-")) : [];

  const talkState = (): TalkState => ({
    to: everyone ? "all" : [...selected],
    group: $<HTMLInputElement>("group").checked,
    windowSec,
    noReply: [...noReply],
    open: [...openMic],
  });

  function apply() {
    if (!room) return;
    const s = talkState();
    void room.localParticipant.setAttributes(encodeState(s));
    const perms = coachTrackPermissions(s);
    room.localParticipant.setTrackSubscriptionPermissions(
      perms.all,
      perms.allowed.map((participantIdentity) => ({ participantIdentity, allowAll: true })),
    );
  }

  function renderRiders() {
    const ul = $("riders");
    ul.replaceChildren();
    const list = riders();
    $("all").hidden = list.length === 0;
    $("all").classList.toggle("quiet", !everyone);
    if (!list.length) {
      ul.append(
        Object.assign(document.createElement("li"), {
          className: "empty",
          textContent: "No riders yet. Share the lesson code and they will appear here.",
        }),
      );
      return;
    }
    for (const p of list) {
      const li = document.createElement("li");
      li.className = "rider";
      li.dataset.id = p.identity;
      const name = p.name || "Rider";
      const head = document.createElement("div");
      head.className = "row";
      head.append(
        Object.assign(document.createElement("span"), { className: "avatar", textContent: name.charAt(0).toUpperCase() }),
        Object.assign(document.createElement("strong"), { className: "grow", textContent: name }),
        Object.assign(document.createElement("span"), { className: "speaking-dot", title: "Speaking" }),
      );
      const toggles = document.createElement("div");
      toggles.className = "toggles";
      toggles.append(
        toggle("Hears you", everyone || selected.has(p.identity), (v) => {
          if (everyone) {
            everyone = false;
            selected.clear();
            riders().forEach((r) => selected.add(r.identity));
          }
          v ? selected.add(p.identity) : selected.delete(p.identity);
          apply();
          renderRiders();
        }),
        toggle("Can reply", !noReply.has(p.identity), (v) => {
          v ? noReply.delete(p.identity) : noReply.add(p.identity);
          apply();
        }),
        toggle("Open mic", openMic.has(p.identity), (v) => {
          v ? openMic.add(p.identity) : openMic.delete(p.identity);
          apply();
        }),
      );
      li.append(head, toggles);
      ul.append(li);
    }
  }

  $("group-slot").append(
    toggle("Group mode: everyone talks and hears everyone", false, () => apply(), "group"),
  );
  const setWindow = (n: number) => {
    windowSec = Math.min(60, Math.max(1, n));
    $("win-out").textContent = windowSec + " s";
    apply();
  };
  $("win-down").addEventListener("click", () => setWindow(windowSec - 1));
  $("win-up").addEventListener("click", () => setWindow(windowSec + 1));
  $("all").addEventListener("click", () => {
    everyone = true;
    selected.clear();
    apply();
    renderRiders();
  });
  $("sens").addEventListener("input", (e) => (threshold = 1 - Number((e.target as HTMLInputElement).value)));
  $("mute").addEventListener("click", () => {
    muted = !muted;
    $("mute").textContent = muted ? "Unmute" : "Mute";
    if (muted) chip(room ? "live" : "off", room ? "Muted" : "Not live");
  });

  async function endLesson() {
    await mic?.stop();
    await room?.disconnect();
    audioEls.forEach((a) => a.remove());
    audioEls.length = 0;
    room = null;
    mic = null;
    $("controls").hidden = true;
    $("toggle").textContent = "Start lesson";
    $("toggle").classList.remove("danger");
    $("meter").style.setProperty("--level", "0");
    chip("off", "Not live");
  }

  const riderUrl = joinTarget("rider", params.code, params.name) ?? "/";
  $("rider-link").setAttribute("href", riderUrl);
  $("switch").addEventListener("click", async () => {
    await endLesson();
    location.href = riderUrl;
  });

  $("toggle").addEventListener("click", async () => {
    if (room) {
      await endLesson();
      note("Lesson ended");
      return;
    }
    try {
      note("");
      chip("wait", "Starting");
      const { token, url } = await fetchToken(params, getCoachId(safeStorage(), params.code));
      const r = await connectToRoom(token, url);
      room = r;
      await r.startAudio().catch(() => {});
      r.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        const el = track.attach() as HTMLMediaElement;
        document.body.appendChild(el);
        audioEls.push(el);
      });
      const refresh = () => {
        renderRiders();
        apply();
      };
      r.on(RoomEvent.ParticipantConnected, refresh).on(RoomEvent.ParticipantDisconnected, refresh);
      r.on(RoomEvent.ActiveSpeakersChanged, () => {
        root.querySelectorAll<HTMLElement>("li[data-id]").forEach((li) => {
          const p = r.remoteParticipants.get(li.dataset.id!);
          li.querySelector(".speaking-dot")!.classList.toggle("on", !!p?.isSpeaking);
        });
      });
      r.on(RoomEvent.Reconnecting, () => chip("wait", "Reconnecting"));
      r.on(RoomEvent.Reconnected, () => {
        chip("live", "Live");
        apply();
      });
      mic = await startGatedMic(r, {
        getThreshold: () => threshold,
        isMuted: () => muted,
        onOpen: (open) => {
          if (!muted) chip(open ? "air" : "live", open ? "Transmitting" : "Live");
        },
      });
      const buf = new Uint8Array(mic.analyser.fftSize);
      const analyser = mic.analyser;
      const meter = () => {
        if (!room) return;
        analyser.getByteTimeDomainData(buf);
        let max = 0;
        for (const v of buf) max = Math.max(max, Math.abs(v - 128) / 128);
        $("meter").style.setProperty("--level", String(Math.min(1, max * 1.5)));
        requestAnimationFrame(meter);
      };
      meter();
      $("controls").hidden = false;
      refresh();
      $("toggle").textContent = "End lesson";
      $("toggle").classList.add("danger");
      chip("live", "Live");
    } catch (err) {
      const e = err as Error;
      note(e.name === "NotAllowedError" ? "Microphone blocked. Allow mic access in your browser settings, then try again." : e.message);
      $("rider-link").hidden = !e.message.includes("already coaching");
      await mic?.stop().catch(() => {});
      await room?.disconnect();
      room = null;
      mic = null;
      chip("off", "Not live");
    }
  });
}
