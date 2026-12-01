import { joinTarget, shareLink } from "../lib/landing";

export function mountLanding(root: HTMLElement, prefillCode: string) {
  root.innerHTML = `
    <main class="stack">
      <header class="stack-sm" style="padding-top:.5rem">
        <h1>Hear your coach without the shouting</h1>
        <p class="lead">Start a lesson, share the code, and riders listen through their own earphones.</p>
      </header>

      <section class="card stack" aria-labelledby="start-h">
        <h2 id="start-h">Start a lesson</h2>
        <button class="btn" id="create">Create lesson</button>
        <div id="created" class="stack" hidden>
          <p class="muted small">Share this code with your riders</p>
          <div class="boards" id="boards" aria-label="Lesson code"></div>
          <div class="row">
            <button class="btn quiet" id="copy">Share link</button>
            <button class="btn quiet" id="copy-code">Copy code</button>
          </div>
        </div>
      </section>

      <section class="card stack" aria-labelledby="join-h">
        <h2 id="join-h">Join a lesson</h2>
        <label class="field">Your name
          <input type="text" id="name" maxlength="30" autocomplete="given-name" enterkeyhint="next">
        </label>
        <label class="field">Lesson code
          <input type="text" id="join-code" class="code" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" inputmode="text" placeholder="ABC234">
        </label>
        <button class="btn" id="as-rider">Join as rider</button>
        <button class="btn quiet" id="as-coach">Join as coach</button>
        <p id="msg" class="notice" role="alert"></p>
      </section>
    </main>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  const input = $<HTMLInputElement>("join-code");
  input.value = prefillCode;
  const msg = (s: string) => ($("msg").textContent = s);
  const nameInput = $<HTMLInputElement>("name");
  try {
    nameInput.value = localStorage.getItem("lessonName") ?? "";
  } catch {}

  let code = "";
  let link = "";
  $("create").addEventListener("click", async () => {
    msg("");
    try {
      const res = await fetch("/api/session", { method: "POST" });
      if (res.status === 429) throw new Error("Too many attempts. Wait a minute and try again.");
      if (!res.ok) throw new Error("Could not create the lesson. Check your connection and try again.");
      code = ((await res.json()) as { code: string }).code;
      link = shareLink(location.origin, code);
      $("boards").replaceChildren(
        ...[...code].map((ch) => Object.assign(document.createElement("span"), { className: "board", textContent: ch })),
      );
      $("created").hidden = false;
      input.value = code;
    } catch (err) {
      msg((err as Error).message);
    }
  });
  $("copy").addEventListener("click", async () => {
    try {
      if (navigator.share) await navigator.share({ url: link, title: "Join my lesson" });
      else await navigator.clipboard.writeText(link);
      msg("Link ready to send");
    } catch {
      msg(link);
    }
  });
  $("copy-code").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code);
      msg("Code copied");
    } catch {
      msg(code);
    }
  });
  for (const role of ["rider", "coach"] as const) {
    $("as-" + role).addEventListener("click", () => {
      if (!nameInput.value.trim()) return msg("Enter your name to join");
      const target = joinTarget(role, input.value, nameInput.value);
      if (!target) return msg("Enter the 6-character lesson code, and a name up to 30 characters");
      try {
        localStorage.setItem("lessonName", nameInput.value.trim());
      } catch {}
      location.href = target;
    });
  }
}
