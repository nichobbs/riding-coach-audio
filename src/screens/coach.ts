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

export function mountCoach(root: HTMLElement, params: JoinParams) {
  root.innerHTML = `
    <h1>Coach: ${params.name.replace(/[<>&]/g, "")}</h1>
    <p id="status">Ready</p>
    <button id="toggle">Start lesson</button>
    <button id="switch">Switch to rider</button>
    <a id="rider-link" href="#" hidden>Join as a rider instead</a>
    <div><meter id="level" min="0" max="1" value="0"></meter> <span id="tx">Silent</span></div>
    <label>Sensitivity <input id="sens" type="range" min="0.1" max="0.9" step="0.05" value="0.5"></label>
    <button id="mute">Mute</button>
    <section id="controls" hidden>
      <label><input type="checkbox" id="group"> Group mode (everyone talks, everyone hears)</label>
      <label>Reply window (s) <input id="win" type="number" min="1" max="60" value="5" style="width:4rem"></label>
      <button id="all">Talk to everyone</button>
      <ul id="riders" style="list-style:none;padding:0"></ul>
    </section>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  const status = (s: string) => ($("status").textContent = s);

  let room: Room | null = null;
  let mic: GatedMic | null = null;
  let muted = false;
  let threshold = 0.5;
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
    windowSec: Number($<HTMLInputElement>("win").value) || 5,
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
    ul.innerHTML = "";
    for (const p of riders()) {
      const li = document.createElement("li");
      li.dataset.id = p.identity;
      const name = document.createElement("strong");
      name.textContent = p.name || "Rider";
      li.append(name, " ", Object.assign(document.createElement("span"), { className: "speaking" }));
      const box = (label: string, checked: boolean, onChange: (v: boolean) => void) => {
        const l = document.createElement("label");
        const i = document.createElement("input");
        i.type = "checkbox";
        i.checked = checked;
        i.addEventListener("change", () => onChange(i.checked));
        l.append(" ", i, " " + label);
        li.append(l);
      };
      box("Talk to", everyone || selected.has(p.identity), (v) => {
        if (everyone) {
          everyone = false;
          selected.clear();
          riders().forEach((r) => selected.add(r.identity));
        }
        v ? selected.add(p.identity) : selected.delete(p.identity);
        apply();
        renderRiders();
      });
      box("Replies", !noReply.has(p.identity), (v) => {
        v ? noReply.delete(p.identity) : noReply.add(p.identity);
        apply();
      });
      box("Open mic", openMic.has(p.identity), (v) => {
        v ? openMic.add(p.identity) : openMic.delete(p.identity);
        apply();
      });
      ul.append(li);
    }
  }

  $("all").addEventListener("click", () => {
    everyone = true;
    selected.clear();
    apply();
    renderRiders();
  });
  $("group").addEventListener("change", apply);
  $("win").addEventListener("change", apply);
  $("sens").addEventListener("input", (e) => (threshold = 1 - Number((e.target as HTMLInputElement).value)));
  $("mute").addEventListener("click", () => {
    muted = !muted;
    $("mute").textContent = muted ? "Unmute" : "Mute";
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
      status("Lesson ended");
      return;
    }
    try {
      status("Starting...");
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
          li.querySelector(".speaking")!.textContent = p?.isSpeaking ? "(speaking)" : "";
        });
      });
      r.on(RoomEvent.Reconnecting, () => status("Reconnecting..."));
      r.on(RoomEvent.Reconnected, () => {
        status("Live");
        apply();
      });
      mic = await startGatedMic(r, {
        getThreshold: () => threshold,
        isMuted: () => muted,
        onOpen: (open) => ($("tx").textContent = open ? "Transmitting" : "Silent"),
      });
      const buf = new Uint8Array(mic.analyser.fftSize);
      const analyser = mic.analyser;
      const meter = () => {
        if (!room) return;
        analyser.getByteTimeDomainData(buf);
        let max = 0;
        for (const v of buf) max = Math.max(max, Math.abs(v - 128) / 128);
        $<HTMLMeterElement>("level").value = max;
        requestAnimationFrame(meter);
      };
      meter();
      $("controls").hidden = false;
      refresh();
      $("toggle").textContent = "Stop lesson";
      status("Live");
    } catch (err) {
      const e = err as Error;
      status(e.name === "NotAllowedError" ? "Microphone blocked: allow mic access and retry" : e.message);
      $("rider-link").hidden = !e.message.includes("already coaching");
      await mic?.stop().catch(() => {});
      await room?.disconnect();
      room = null;
      mic = null;
    }
  });
}
