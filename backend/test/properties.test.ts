// Testes de propriedade sem dependências: PRNG determinístico e muitos casos por propriedade.
import test from "node:test";
import assert from "node:assert/strict";
import { hasImageMagic } from "../src/inputs.js";
import { signFile, verifyFile } from "../src/signing.js";
import type { PollResult } from "../src/model.js";

// LCG determinístico: falha reproduzível pelo seed.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const rnd = rng(0xc0ffee);
const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_";
const word = (n: number) => Array.from({ length: n }, () => alphabet[Math.floor(rnd() * alphabet.length)]).join("");
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];

test("propriedade: link assinado só verifica com nome, segredo e expiração originais", () => {
  const now = Date.now();
  for (let i = 0; i < 150; i++) {
    const name = `${word(1 + Math.floor(rnd() * 20))}.mp4`;
    const secret = word(8 + Math.floor(rnd() * 24));
    const ttl = 1_000 + Math.floor(rnd() * 86_400_000);
    const url = new URL("http://x" + signFile(name, secret, ttl, now));
    const exp = url.searchParams.get("exp")!;
    const sig = url.searchParams.get("sig")!;

    assert.equal(verifyFile(name, exp, sig, secret, now + 1), true, `caso ${i}: assinatura válida`);
    assert.equal(verifyFile(name, exp, sig, secret, now + ttl + 1), false, `caso ${i}: expirada`);
    assert.equal(verifyFile(`${name}.outro`, exp, sig, secret, now + 1), false, `caso ${i}: outro nome`);
    assert.equal(verifyFile(name, exp, sig, secret + "x", now + 1), false, `caso ${i}: outro segredo`);
    assert.equal(verifyFile(name, String(Number(exp) + 1), sig, secret, now + 1), false, `caso ${i}: exp adulterado`);
    assert.equal(verifyFile(name, exp, sig.slice(0, -1) + (sig.endsWith("a") ? "b" : "a"), secret, now + 1), false, `caso ${i}: sig adulterada`);
  }
});

test("propriedade: status do agregador mapeia para o modelo unificado (maiúsculas/minúsculas)", async () => {
  const N = "PROPS";
  process.env[`GENERIC_${N}_URL`] = "https://aggregator.test";
  process.env[`GENERIC_${N}_CREATE`] = "/jobs";
  process.env[`GENERIC_${N}_POLL`] = "/jobs/{id}";
  process.env[`GENERIC_${N}_VIDEO_FIELD`] = "video";
  process.env[`GENERIC_${N}_CAPS`] = JSON.stringify({ durations: [5], aspects: ["9:16"], qualities: ["std"] });
  const { genericProvider } = await import("../src/providers/generic.js");

  const cases = [
    ["completed", "succeeded"], ["succeeded", "succeeded"], ["done", "succeeded"], ["finished", "succeeded"],
    ["failed", "failed"], ["error", "failed"], ["canceled", "canceled"], ["cancelled", "canceled"],
    ["processing", "running"], ["queued", "running"], ["running", "running"], [word(12), "running"],
  ] as const;

  const realFetch = globalThis.fetch;
  let current = "processing";
  globalThis.fetch = (async () => new Response(JSON.stringify({
    request_id: "p1", status: current, video: { url: "https://cdn.example/x.mp4" },
  }), { status: 200 })) as any;

  try {
    const prov = genericProvider("props");
    assert.ok(prov);
    for (let i = 0; i < 120; i++) {
      const [raw, expected] = pick(cases);
      current = rnd() < 0.5 ? String(raw).toUpperCase() : String(raw);
      const r: PollResult = await prov!.poll("p1");
      assert.equal(r.status, expected, `caso ${i}: status "${current}"`);
      assert.equal(r.remoteUrl, "https://cdn.example/x.mp4");
    }
  } finally {
    globalThis.fetch = realFetch;
    delete process.env[`GENERIC_${N}_URL`];
    delete process.env[`GENERIC_${N}_CREATE`];
    delete process.env[`GENERIC_${N}_POLL`];
    delete process.env[`GENERIC_${N}_VIDEO_FIELD`];
    delete process.env[`GENERIC_${N}_CAPS`];
  }
});

test("propriedade: hasImageMagic nunca lança e só aceita assinaturas reais", () => {
  const mimes = ["image/png", "image/jpeg", "image/webp", "image/gif", "text/plain", ""];
  for (let i = 0; i < 200; i++) {
    const len = Math.floor(rnd() * 40);
    const buf = Buffer.from(Array.from({ length: len }, () => Math.floor(rnd() * 256)));
    const mime = pick(mimes);
    assert.doesNotThrow(() => hasImageMagic(buf, mime));
    // Evita a chance (1/2^32) de um buffer aleatório coincidir com a assinatura de PNG.
    if (!(len >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && mime === "image/png")) {
      assert.equal(hasImageMagic(buf, mime), false, `caso ${i}: bytes aleatórios não são imagem`);
    }
  }
  assert.equal(hasImageMagic(Buffer.from([0x89, 0x50, 0x4e, 0x47]), "image/png"), true);
  assert.equal(hasImageMagic(Buffer.from([0xff, 0xd8, 0xff]), "image/jpeg"), true);
  assert.equal(hasImageMagic(Buffer.from("RIFF....WEBP"), "image/webp"), true);
});
