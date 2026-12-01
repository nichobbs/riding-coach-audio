import { joinTarget, shareLink } from "../lib/landing";

export function mountLanding(root: HTMLElement, prefillCode: string) {
  root.innerHTML = `
    <h1>Lesson audio</h1>
    <section>
      <h2>Start a session</h2>
      <button id="create">Create session</button>
      <div id="created" hidden>
        <p>Share this code, or the link:</p>
        <p id="code" style="font-size:2.5rem;letter-spacing:.2em;font-family:monospace"></p>
        <button id="copy">Copy link</button>
      </div>
    </section>
    <section>
      <h2>Join a session</h2>
      <input id="name" placeholder="Your name" maxlength="30" autocomplete="given-name"
        style="font-size:1.5rem;width:100%;box-sizing:border-box;margin-bottom:.5rem">
      <input id="join-code" placeholder="6-character code" maxlength="12" autocapitalize="characters"
        autocomplete="off" style="font-size:1.5rem;width:100%;box-sizing:border-box">
      <button id="as-rider">Join as rider</button>
      <button id="as-coach">Join as coach</button>
      <p id="msg" role="alert"></p>
    </section>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  const input = $<HTMLInputElement>("join-code");
  input.value = prefillCode;
  const msg = (s: string) => ($("msg").textContent = s);
  const nameInput = $<HTMLInputElement>("name");
  try {
    nameInput.value = localStorage.getItem("lessonName") ?? "";
  } catch {}

  let link = "";
  $("create").addEventListener("click", async () => {
    msg("");
    try {
      const res = await fetch("/api/session", { method: "POST" });
      if (res.status === 429) throw new Error("Too many attempts, try again shortly.");
      if (!res.ok) throw new Error("Could not create a session.");
      const { code } = (await res.json()) as { code: string };
      link = shareLink(location.origin, code);
      $("code").textContent = code;
      $("created").hidden = false;
      input.value = code;
    } catch (err) {
      msg((err as Error).message);
    }
  });
  $("copy").addEventListener("click", async () => {
    try {
      if (navigator.share) await navigator.share({ url: link });
      else await navigator.clipboard.writeText(link);
      msg("Link ready to share");
    } catch {
      msg(link);
    }
  });
  for (const role of ["rider", "coach"] as const) {
    $("as-" + role).addEventListener("click", () => {
      if (!nameInput.value.trim()) return msg("Enter your name");
      const target = joinTarget(role, input.value, nameInput.value);
      if (!target) return msg("Enter the 6-character code and a name up to 30 characters");
      try {
        localStorage.setItem("lessonName", nameInput.value.trim());
      } catch {}
      location.href = target;
    });
  }
}
