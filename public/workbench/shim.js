// Answers the page's requests from rec.json, a saved sample.
(() => {
  const real = window.fetch.bind(window); let R; const ready = real("/workbench/rec.json").then((r) => r.json()).then((x) => { R = x; R.has = new Set(x.pics); });
  window.wbPage = (path, p, other) => { const a = R?.pdf[path], b = other && R?.pdf[other], k = b ? `${a}-${p}-${b}` : ""; return `/workbench/pages/${b && R.has.has(k) ? k : `${a}-${p}`}.avif`; };
  const list = (rows, q) => rows.filter((c) => (q.kind === "all" || !q.kind || c.kind === q.kind) && (!q.q || (c.sample_text + c.canonical_pdf).toLowerCase().includes(q.q.toLowerCase())));
  const now = () => new Date().toISOString();
  const answer = (path, q, body) => {
    let m;
    if (path === "/api/duplicates") return R.duplicates;
    if (path === "/api/duplicates/compare") return R.compare[q.left + "|" + q.right];
    if (path === "/api/duplicates/review") { const review = body.status || body.note ? { status: body.status, note: body.note, updated_at: now() } : null; if (review) R.duplicates.reviews[body.canonical] = review; else delete R.duplicates.reviews[body.canonical]; return { ok: true, canonical: body.canonical, review }; }
    if (path === "/api/page-dedup/summary") return R.dedup;
    if (path === "/api/page-dedup/clusters") { const c = list(R.body.rows, q); return { total: c.length, offset: 0, limit: 100, clusters: c }; }
    if ((m = path.match(/^\/api\/page-dedup\/cluster\/(.+)$/))) return R.body.detail[m[1]];
    const H = R.exact_head, st = (h) => H.reviews[h]?.status || (H.auto_approved ? "approved" : "");
    if (path === "/api/exact-pages/clusters") { const c = list(R.exact.rows, q).filter((x) => !q.status || q.status === "all" || (q.status === "unreviewed" ? !st(x.exact_hash) : st(x.exact_hash) === q.status)); return { ...H, total: c.length, clusters: c }; }
    if (path === "/api/exact-pages/spot-check") return { seed: +q.seed, count: R.exact.rows.length, clusters: R.exact.rows.map((c) => ({ ...c, stratum: c.kind === "text" ? "text_2p" : c.kind })) };
    if (path === "/api/exact-pages/auto-approve") { H.auto_approved = body.action !== "clear_auto_approved"; H.auto_approved_at = H.auto_approved ? now() : null; return { ok: true, auto_approved: H.auto_approved, auto_approved_at: H.auto_approved_at }; }
    if (path === "/api/exact-pages/review") { const review = body.status || body.note ? { status: body.status, note: body.note, updated_at: now() } : null; if (review) H.reviews[body.exact_hash] = review; else delete H.reviews[body.exact_hash]; return { ok: true, exact_hash: body.exact_hash, review }; }
    if ((m = path.match(/^\/api\/exact-pages\/cluster\/(.+)$/))) return R.exact.detail[m[1]];
    if (path === "/api/workflows") return R.workflows.filter((w) => !w.type.startsWith("temporal-sys"));
    if (path === "/api/queues") return R.schema.task_queues.map((queue) => ({ queue, workflow_pollers: [], activity_pollers: [], backlog: 0 }));
    if (path === "/api/schema") return R.schema;
    if (path === "/api/step1-united/summary") return R.step1;
  };
  window.fetch = async (url, o = {}) => {
    const u = String(url); if (!u.startsWith("/api/")) return real(url, o);
    await ready; const x = new URL(u, location.origin), q = Object.fromEntries(x.searchParams), got = answer(decodeURIComponent(x.pathname), q, o.body ? JSON.parse(o.body) : {});
    return new Response(JSON.stringify(got ?? { detail: x.pathname.includes("/workflows/") ? "Workflows can only be started on the Mac." : "Not in this public copy, which holds a sample." }), { status: got ? 200 : 404, headers: { "Content-Type": "application/json" } });
  };
})();
