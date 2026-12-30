# United sites, public copy

A static copy of the United start page and its sites for Vercel. No server: every link opens a page in `public/`.

```bash
npx vercel --prod                                   # put it online
python3 -m http.server 8590 --directory public      # or look at it here: http://127.0.0.1:8590
```

| Site | What this copy holds |
|---|---|
| Provider search agent, Provider directories | 5 of 277 directories. The real Python code of `agent_ui` and `provider_review` runs in the visitor's browser (Pyodide), on a small database in `public/live/data.zip` |
| Evals, Hill climbing, Stats | All results of the last run |
| Workbench | A sample of the duplicate groups |
| Opus review | 150 of 672 pages |
| Colab page review | The 209 test pages |
| Data flywheel, Table or figure?, Drug lists | All pages, with smaller pictures |
| Temporal, PDF profiler | Pages written for this copy |

Answers given on these pages stay in the browser tab. Size: 92 MB; Vercel's free plan takes 100 MB.
