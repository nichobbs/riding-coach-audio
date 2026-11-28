import { parseJoinParams } from "./lib/joinParams";
import { mountCoach } from "./screens/coach";
import { mountRider } from "./screens/rider";

const root = document.getElementById("app")!;
const params = parseJoinParams(location.href);
if (!params) {
  root.innerHTML = "<p>This link is missing its lesson details. Ask your coach for a new link.</p>";
} else if (params.role === "coach") {
  mountCoach(root, params);
} else {
  mountRider(root, params);
}
