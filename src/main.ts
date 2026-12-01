import "./styles.css";
import { normalizeCode, parseJoinParams } from "./lib/joinParams";

const root = document.getElementById("app")!;
const params = parseJoinParams(location.href);
const path = location.pathname.replace(/\/+$/, "");

if (path === "" || path === "/") {
  const prefill = new URLSearchParams(location.search).get("code") ?? "";
  import("./screens/landing").then((m) => m.mountLanding(root, prefill));
} else if (!params) {
  // Link without a name (or with a bad code): send them to the landing page, keeping a valid code.
  const code = normalizeCode(new URLSearchParams(location.search).get("code") ?? "");
  location.replace(code ? `/?code=${code}` : "/");
} else if (params.role === "coach") {
  import("./screens/coach").then((m) => m.mountCoach(root, params));
} else {
  import("./screens/rider").then((m) => m.mountRider(root, params));
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
