// The pages ask /api/... as they do on the Mac. Here the answer comes from the same Python code, running in this browser tab.
(() => {
  const site = document.currentScript.dataset.site, fixed = { "/api/evals": "/agent/evals.json", "/api/climbing": "/agent/climbing.json" }, real = window.fetch.bind(window), wait = new Map();
  let worker, next = 1, up = false;
  const start = () => { if (worker) return worker; worker = new Worker("/live/worker.mjs", { type: "module" }); worker.onmessage = ({ data }) => { if (data.ready) { up = true; document.getElementById("pystart")?.remove(); return; } wait.get(data.id)?.(data); wait.delete(data.id); }; worker.onerror = () => { for (const f of wait.values()) f({ status: 500, text: JSON.stringify({ error: "Python could not start in this browser. Try a newer Chrome, Safari, Edge or Firefox." }) }); wait.clear(); }; return worker; };
  start();
  document.addEventListener("DOMContentLoaded", () => { const b = document.getElementById("copybar"); if (b && !up) { const m = document.createElement("span"); m.id = "pystart"; m.role = "status"; m.textContent = "Starting Python in your browser, a few seconds…"; m.style = "margin-left:auto;flex:none;color:#ffd479"; b.append(m); } });
  window.fetch = async (url, o = {}) => {
    const u = String(url); if (!u.startsWith("/api/")) return real(url, o);
    if (site === "agent" && fixed[u]) return real(fixed[u]);
    const id = next++, w = start(), got = await new Promise((ok) => { wait.set(id, ok); w.postMessage({ id, site, method: o.method ?? "GET", path: u, body: o.body ?? "" }); });
    return new Response(got.text, { status: got.status, headers: { "Content-Type": "application/json" } });
  };
})();
