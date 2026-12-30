import { loadPyodide } from "./pyodide.mjs";
const ready = (async () => {
  const base = new URL("./", import.meta.url).href;
  const [py, zip, bridge] = await Promise.all([loadPyodide({ indexURL: base }), fetch(base + "data.zip").then((r) => { if (!r.ok) throw Error("data.zip " + r.status); return r.arrayBuffer(); }), fetch(base + "bridge.py").then((r) => r.text())]);
  py.unpackArchive(zip, "zip", { extractDir: "/app" });
  py.runPython(bridge);
  postMessage({ ready: true });
  return py.globals.get("call");
})();
onmessage = async ({ data: { id, site, method, path, body } }) => {
  try { const call = await ready, r = call(site, method, path, body ?? ""), [status, text] = r.toJs(); r.destroy(); postMessage({ id, status, text }); }
  catch (e) { postMessage({ id, status: 500, text: JSON.stringify({ error: String(e?.message ?? e).slice(-400) }) }); }
};
