import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "videogen-sse-"));
Object.assign(process.env, { APP_KEY: "k", PROVIDER: "mock", LOG_LEVEL: "error" });

let server: any, base = "";
const H = { "X-App-Key": "k" };

test("sse: evento inicial com o job + 404 para id de outro dono/inexistente", async () => {
  const { createApp } = await import("../src/app.js");
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;

  const created = await fetch(base + "/jobs", {
    method: "POST", headers: { ...H, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "eventos" }),
  });
  assert.equal(created.status, 201);
  const job = await created.json();

  const ctrl = new AbortController();
  const res = await fetch(base + `/jobs/${job.id}/events`, { headers: H, signal: ctrl.signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /text\/event-stream/);
  assert.equal(res.headers.get("cache-control"), "no-cache, no-transform");

  const reader = res.body!.getReader();
  const { value } = await reader.read();
  assert.ok(value, "primeiro chunk do stream");
  const chunk = new TextDecoder().decode(value);
  assert.match(chunk, /^event: job\ndata: /);
  const data = JSON.parse(chunk.split("\n")[1].replace(/^data: /, ""));
  assert.equal(data.id, job.id);
  assert.equal(data.status, "queued");
  assert.equal(data.progress, 0);

  ctrl.abort();
  await reader.cancel().catch(() => { /* abortado */ });

  assert.equal((await fetch(base + "/jobs/nao-existe/events", { headers: H })).status, 404);
});

test("sse: teardown", async () => {
  server.close();
  server.closeIdleConnections();
  await new Promise((r) => server.once("close", r));
});
