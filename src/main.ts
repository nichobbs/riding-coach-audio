import { parseJoinParams } from "./lib/joinParams";

const root = document.getElementById("app")!;
const params = parseJoinParams(location.href);
if (!params) {
  root.innerHTML = "<p>This link is missing its lesson details. Ask your coach for a new link.</p>";
} else if (params.role === "coach") {
  import("./screens/coach").then((m) => m.mountCoach(root, params));
} else {
  import("./screens/rider").then((m) => m.mountRider(root, params));
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
