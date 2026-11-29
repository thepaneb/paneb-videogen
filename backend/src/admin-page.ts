// Painel web do admin: HTML/CSS/JS inline, sem build e sem dependências.
// A página em si é pública (não contém dados); os dados vêm de /admin/* com o
// token Bearer digitado pelo operador (guardado só no localStorage do navegador).
export const ADMIN_PAGE = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>VideoGen · Admin</title>
<style>
 :root { color-scheme: dark; --bg:#0f1115; --card:#171a21; --line:#262b36; --fg:#e7e9ee; --dim:#9aa3b2; --accent:#7c5cff; --ok:#3ddc97; --err:#ff6b6b; }
 * { box-sizing: border-box; }
 body { margin:0; font:14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; background:var(--bg); color:var(--fg); }
 header { display:flex; align-items:center; gap:12px; padding:16px 20px; border-bottom:1px solid var(--line); position:sticky; top:0; background:var(--bg); z-index:1; }
 header h1 { font-size:16px; margin:0; font-weight:650; letter-spacing:.2px; }
 main { max-width:980px; margin:0 auto; padding:20px; display:grid; gap:16px; }
 .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px; }
 .row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
 .sp { flex:1; }
 .muted { color:var(--dim); font-size:12px; }
 button { border:1px solid var(--line); background:#1f2430; color:var(--fg); border-radius:8px; padding:7px 12px; cursor:pointer; font:inherit; }
 button:hover:not(:disabled) { border-color:var(--accent); }
 button:disabled { opacity:.45; cursor:not-allowed; }
 button.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
 input, select { background:#11141a; border:1px solid var(--line); color:var(--fg); border-radius:8px; padding:7px 10px; font:inherit; }
 input[type=password] { width:min(420px, 60vw); }
 table { width:100%; border-collapse:collapse; font-size:13px; margin-top:12px; }
 th, td { text-align:left; padding:8px 10px; border-bottom:1px solid var(--line); }
 th { color:var(--dim); font-weight:500; font-size:12px; text-transform:uppercase; letter-spacing:.4px; }
 .pill { display:inline-flex; gap:6px; align-items:center; padding:3px 9px; border-radius:999px; border:1px solid var(--line); font-size:12px; }
 .ok { color:var(--ok); border-color:rgba(61,220,151,.4); }
 .warn { color:#ffd166; border-color:rgba(255,209,102,.4); }
 .err { color:var(--err); border-color:rgba(255,107,107,.4); }
 .banner { margin-top:12px; border:1px solid var(--err); background:rgba(255,107,107,.12); padding:10px 12px; border-radius:10px; white-space:pre-wrap; }
 .grid3 { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; margin-top:14px; }
 .big { font-size:26px; font-weight:650; }
 ul { margin:6px 0 0; padding-left:20px; }
 details { margin-top:10px; }
 summary { cursor:pointer; color:var(--dim); }
</style>
</head>
<body>
<header>
  <h1>VideoGen · Admin</h1>
  <span class="sp"></span>
  <span id="auth" class="pill">sem token</span>
</header>
<main>
  <section class="card">
    <div class="row">
      <input id="token" type="password" placeholder="ADMIN_TOKEN (Bearer)" autocomplete="off">
      <button id="save" class="primary">Conectar</button>
      <button id="clear">Esquecer</button>
      <span class="muted">O token fica só nesta aba (sessionStorage) e não vai para a raiz do host.</span>
    </div>
    <div id="banner" class="banner" hidden></div>
  </section>

  <section class="card">
    <div class="row">
      <strong>Worker</strong>
      <span id="paused" class="pill">—</span>
      <span class="sp"></span>
      <button id="pause">Pausar</button>
      <button id="resume">Retomar</button>
      <button id="runnow" class="primary">Rodar agora</button>
    </div>
    <div class="grid3">
      <div><div class="muted">Fila (ativos)</div><div id="depth" class="big">—</div></div>
      <div><div class="muted">Em execução</div><div id="inflight" class="big">—</div></div>
      <div><div class="muted">Travados</div><div id="stuck" class="big">—</div></div>
    </div>
    <div id="stuckList" class="muted" style="margin-top:8px"></div>
    <div id="statusMsg" class="muted" style="margin-top:6px">—</div>
  </section>

  <section class="card">
    <div class="row">
      <strong>Desempenho</strong>
      <select id="days">
        <option value="7">7 dias</option>
        <option value="30" selected>30 dias</option>
        <option value="90">90 dias</option>
      </select>
      <button id="reloadStats">Atualizar</button>
      <span id="statsMsg" class="muted"></span>
    </div>
    <div id="statsEmpty" class="muted" style="margin-top:12px" hidden>Sem jobs na janela.</div>
    <table id="statsTable" hidden>
      <thead><tr><th>Provedor</th><th>Jobs</th><th>Sucesso</th><th>p50</th><th>p95</th></tr></thead>
      <tbody></tbody>
    </table>
    <details>
      <summary>Top prompts (prefixo)</summary>
      <ul id="topPrompts"></ul>
    </details>
  </section>
</main>
<script>
(function(){
  "use strict";
  var KEY = "videogenAdminToken";
  // Base do app (ex.: "/videogen" quando servido atrás do Caddy); "" no acesso direto.
  var BASE = location.pathname.replace(/\/admin\/?$/, "");
  var token = sessionStorage.getItem(KEY) || "";
  function $(id){ return document.getElementById(id); }

  function fmtSec(s){ if (s == null) return "—"; if (s < 90) return Math.round(s) + " s"; var m = s / 60; return (m < 90 ? m.toFixed(1) + " min" : (m / 60).toFixed(1) + " h"); }
  function fmtPct(v){ return v == null ? "—" : (v * 100).toFixed(1) + "%"; }
  function setBanner(msg){ var b = $("banner"); if (!msg) { b.hidden = true; b.textContent = ""; return; } b.hidden = false; b.textContent = msg; }
  function authBadge(){ var a = $("auth"); if (!token) { a.textContent = "sem token"; a.className = "pill"; } else { a.textContent = "token salvo"; a.className = "pill ok"; } }

  function api(path, opts){
    opts = opts || {};
    var headers = { "Authorization": "Bearer " + token };
    if (opts.body) headers["Content-Type"] = "application/json";
    return fetch(path, { method: opts.method || "GET", headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
      .then(function(r){
        if (r.status === 404) throw new Error("ADMIN_TOKEN não configurado no servidor (rotas /admin respondem 404).");
        if (r.status === 401) throw new Error("Token inválido.");
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });
  }

  function renderStatus(s){
    $("paused").textContent = s.paused ? "pausado" : "ativo";
    $("paused").className = "pill " + (s.paused ? "warn" : "ok");
    $("depth").textContent = s.depth;
    $("inflight").textContent = s.inFlight.length;
    $("stuck").textContent = s.stuck.length;
    $("stuck").className = "big " + (s.stuck.length ? "err" : "");
    $("stuckList").textContent = s.stuck.length ? s.stuck.map(function(j){ return j.id.slice(0, 8) + " · " + j.provider + " · " + j.status + " · " + fmtSec(j.stuckSec) + " sem update"; }).join("  |  ") : "";
    $("statusMsg").textContent = "atualizado " + new Date().toLocaleTimeString("pt-BR");
  }

  function loadStatus(){
    if (!token) { $("statusMsg").textContent = "conecte com o ADMIN_TOKEN para ver a fila."; return; }
    api(BASE + "/admin/worker/status").then(renderStatus).catch(function(e){ $("statusMsg").textContent = e.message; });
  }

  function loadStats(){
    if (!token) return;
    $("statsMsg").textContent = "carregando…";
    api(BASE + "/admin/stats?days=" + encodeURIComponent($("days").value)).then(function(s){
      var tbody = $("statsTable").querySelector("tbody");
      tbody.innerHTML = "";
      $("statsTable").hidden = s.providers.length === 0;
      $("statsEmpty").hidden = s.providers.length > 0;
      s.providers.forEach(function(p){
        var tr = document.createElement("tr");
        [p.provider, String(p.jobs), fmtPct(p.successRate), fmtSec(p.p50Sec), fmtSec(p.p95Sec)].forEach(function(v){
          var td = document.createElement("td"); td.textContent = v; tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      var ul = $("topPrompts"); ul.innerHTML = "";
      if (!s.topPrompts.length) { var li = document.createElement("li"); li.className = "muted"; li.textContent = "sem prompts"; ul.appendChild(li); }
      s.topPrompts.forEach(function(t){ var item = document.createElement("li"); item.textContent = "×" + t.count + " — " + t.prefix; ul.appendChild(item); });
      $("statsMsg").textContent = "janela de " + s.days + " dias";
    }).catch(function(e){ $("statsMsg").textContent = e.message; });
  }

  function action(name){
    if (!token) { setBanner("Conecte primeiro."); return; }
    setBanner("");
    api(BASE + "/admin/worker/" + name, { method: "POST" }).then(function(s){
      renderStatus(s);
      if (name === "run-now") setTimeout(loadStatus, 400);
    }).catch(function(e){ setBanner(e.message); });
  }

  $("save").onclick = function(){ var v = $("token").value.trim(); if (!v) { setBanner("Informe o token."); return; } token = v; sessionStorage.setItem(KEY, v); authBadge(); setBanner(""); loadStatus(); loadStats(); };
  $("clear").onclick = function(){ token = ""; sessionStorage.removeItem(KEY); authBadge(); setBanner(""); $("statusMsg").textContent = "—"; $("token").value = ""; };
  $("pause").onclick = function(){ action("pause"); };
  $("resume").onclick = function(){ action("resume"); };
  $("runnow").onclick = function(){ action("run-now"); };
  $("reloadStats").onclick = loadStats;
  $("days").onchange = loadStats;

  if (token) $("token").value = token;
  authBadge();
  loadStatus(); loadStats();
  setInterval(function(){ if (document.visibilityState === "visible") loadStatus(); }, 5000);
})();
</script>
</body>
</html>`;
