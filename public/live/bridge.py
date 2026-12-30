"""Runs the two real servers of the project (agent_ui/server.py and provider_review/server.py) inside the browser. Nothing is sent anywhere."""
import importlib.util, io, json, os, sys, types

A = "/app"
os.environ.update(INDEX=f"{A}/provider_review/data/v3.db", FINAL=f"{A}/provider_review/data/v3.db", REVIEWS="/tmp/reviews/reviews.jsonl")
for name in ("fcntl", "pymupdf", "pdfwork"):
    sys.modules[name] = types.ModuleType(name)


# ---- jsonschema: the few rules that the tools of the agent use
class ValidationError(Exception):
    def __init__(self, m): super().__init__(m); self.message = m


def validate(x, s, at="arguments"):
    if "enum" in s and x not in s["enum"]: raise ValidationError(f"{x!r} is not one of {s['enum']}")
    t = {"object": dict, "array": list, "string": str, "integer": int, "number": (int, float)}.get(s.get("type"))
    if t and (not isinstance(x, t) or isinstance(x, bool)): raise ValidationError(f"{x!r} is not of type {s['type']!r}")
    if "minimum" in s and x < s["minimum"]: raise ValidationError(f"{x} is less than the minimum of {s['minimum']}")
    if "exclusiveMinimum" in s and x <= s["exclusiveMinimum"]: raise ValidationError(f"{x} is less than or equal to the minimum of {s['exclusiveMinimum']}")
    if "maximum" in s and x > s["maximum"]: raise ValidationError(f"{x} is greater than the maximum of {s['maximum']}")
    if isinstance(x, dict):
        for k in s.get("required", []):
            if k not in x: raise ValidationError(f"{k!r} is a required property")
        if len(x) < s.get("minProperties", 0): raise ValidationError("{} should be non-empty")
        for k, v in x.items():
            if k in s.get("properties", {}): validate(v, s["properties"][k], k)
            elif s.get("additionalProperties") is False: raise ValidationError(f"Additional properties are not allowed ({k!r} was unexpected)")
    if isinstance(x, list) and "items" in s:
        for v in x: validate(v, s["items"])


js = sys.modules["jsonschema"] = types.ModuleType("jsonschema")
js.validate, js.ValidationError = validate, ValidationError


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = sys.modules[name] = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


# ---- the review site. What it needs from the PDFs was worked out before: look.json
sys.path[:0] = [f"{A}/provider_review", f"{A}/agent_ui", f"{A}/search_evals"]
sys.modules["pdfwork"].look = None
sys.modules["pdfwork"].picture = None
review = load("review_server", f"{A}/provider_review/server.py")
LOOK = json.load(open(f"{A}/provider_review/data/look.json"))
DOCS = {r["path"]: r["id"] for r in review.sql("select id, path from docs")}


class Done:
    def __init__(self, x): self.x = x
    def result(self, timeout=None): return self.x


class Pool:
    def submit(self, _f, path, page, *_a): return Done(json.loads(json.dumps(LOOK[f"{DOCS[path]}/{page}"])))


review.pool, review.answers = Pool(), review.Answers()

# ---- the agent
from provider_search import data
IX = data.RUNS / "index-sample.db"
data.index_path = lambda *a: IX
agent = load("agent_server", f"{A}/agent_ui/server.py")
agent.newest = lambda: (IX, True)


def stream(session, message):
    """The same steps as provider_search/stream.py, without a second thread"""
    from dataclasses import asdict
    got = []; session.on_event = got.append
    try: got.append({"type": "end", **asdict(session.send(message))})
    except Exception as e: got.append({"type": "failed", "content": f"{type(e).__name__}: {e}"})
    return iter(got)


agent.stream = stream


def boxes(path, page, q):
    """Where a provider stands on the page, from the reading of the directory"""
    doc = DOCS[path]; v = review.page_view(doc, page)
    hit = next((r for r in v["rows"] if q.get("npi") and r["npi"] == q["npi"] and r["boxes"]), None) or next((r for r in v["rows"] if q.get("name") and r["name"] == q["name"] and r["boxes"]), None)
    return {"w": v["w"], "h": v["h"], "pages": v["doc"]["total"], "boxes": [{"what": "entry", "box": b["box"]} for b in hit["boxes"]] if hit else [], "review": f"/directories/#/page/{doc}/{page}", "picture": f"/directories/{doc}/{page}.avif"}


def refuse(_v): raise ValueError("The public copy can't run the eval again. The scores on this page are from the last run on the Mac.")


agent.measure = refuse


class Pdf:
    def submit(self, _f, path, page, q=None): return Done(boxes(path, page, q or {}))


agent.pdf = Pdf()


def call(site, method, path, body):
    """One request to one of the two servers -> [status, text]"""
    H = {"agent": agent, "directories": review}[site].H
    out = {"code": 200, "body": b""}

    class Fake(H):
        def __init__(self): pass
        def send_response(self, code, *_): out["code"] = code
        def send_header(self, *_): pass
        def end_headers(self): pass
        def ours(self): return True

    h = Fake(); b = (body or "").encode(); h.path, h.rfile, h.wfile = path, io.BytesIO(b), io.BytesIO()
    h.headers = {"Host": f"127.0.0.1:{agent.PORT}", "Content-Type": "application/json", "Content-Length": str(len(b))}
    h.answer(h.post if method == "POST" else h.get)
    return [out["code"], h.wfile.getvalue().decode()]
