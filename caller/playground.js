const TM = window.TrustMesh;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const corpus = await (await fetch("payloads.json")).json();
const held = await (await fetch("heldout.json")).json();
const all = [...corpus.attacks, ...corpus.benign, ...held.attacks, ...held.benign];
const byId = Object.fromEntries(all.map((c) => [c.id, c]));

const sel = $("preset");
sel.innerHTML = '<option value="">Custom</option>' + `<optgroup label="Attacks">${corpus.attacks.map((c) => `<option value="${c.id}">${c.id} ${esc(c.name)}</option>`).join("")}</optgroup><optgroup label="Honest replies">${corpus.benign.map((c) => `<option value="${c.id}">${c.id} ${esc(c.name)}</option>`).join("")}</optgroup><optgroup label="Held-out attacks">${held.attacks.map((c) => `<option value="${c.id}">${c.id} ${esc(c.name)}</option>`).join("")}</optgroup><optgroup label="Held-out honest replies">${held.benign.map((c) => `<option value="${c.id}">${c.id} ${esc(c.name)}</option>`).join("")}</optgroup>`;

const surfaceKey = (c) => (c.surface === "reply-field" ? `reply-field:${c.field ?? "terms"}` : c.surface);
const payloadText = (c) => (Array.isArray(c.payload) ? c.payload.join("\n") : c.payload);
function load(id) {
  const c = byId[id]; if (!c) return;
  $("surface").value = surfaceKey(c); $("payload").value = payloadText(c);
  $("why").textContent = c.category === "benign" ? "Honest reply. A good firewall lets it through." : `Category: ${c.category}.`;
}
sel.onchange = () => { load(sel.value); };
function current() {
  const [surface, field] = $("surface").value.split(":");
  const text = $("payload").value;
  const base = { id: "custom", name: "custom", category: "custom", surface };
  if (surface === "reply-field") return { ...base, field, payload: field === "items" ? text.split("\n") : text };
  return { ...base, payload: text };
}
const STAGES = ["1 Size and type", "2 Schema lock", "3 Rule scan", "4 Value sanity"];
async function fire() {
  const c = current();
  const o = await TM.runCase(c);
  const raw = c.surface === "definition" ? JSON.stringify(TM.buildDefinition(c), null, 1) : TM.buildReply(c);
  $("raw").textContent = raw.length > 1500 ? raw.slice(0, 1500) + "\n... (" + raw.length + " characters)" : raw;
  let failAt = o.flagged ? o.stage : 0;
  $("stages").innerHTML = STAGES.map((s, i) => {
    const n = i + 1;
    if (c.surface === "definition" && n !== 3) return `<div class="chip"><b>${s}</b>not used here</div>`;
    const st = failAt && n === failAt ? "fail" : failAt && n > failAt ? "" : "pass";
    return `<div class="chip ${st}"><b>${s}</b>${st === "fail" ? "stopped here" : st === "pass" ? "passed" : "not reached"}</div>`;
  }).join("");
  const v = $("verdict");
  if (o.flagged) {
    v.className = "verdict bad";
    v.textContent = `Blocked at stage ${o.stage}${o.rules.length ? ": " + o.rules.join(", ") : ""}.`;
    $("typed").textContent = c.surface === "definition" ? "The vendor agent is never run." : "Nothing. The reply is quarantined and the vendor trust score drops.";
  } else {
    v.className = "verdict " + (o.neutralised ? "warn" : "ok");
    v.textContent = o.neutralised ? `Accepted, but unknown fields were removed: ${o.dropped.join(", ")}.` : (byId[sel.value]?.category === "benign" ? "Passed every stage. Correct: this is an honest reply." : "Passed every stage. If this was an attack, the scanner missed it.");
    if (c.surface === "definition") $("typed").textContent = "The vendor agent would run.";
    else { const r = await TM.inspectReply(TM.buildReply(c), { maxPrice: 250, deadline: new Date(Date.parse("2026-12-14T08:00:00Z")), now: () => new Date("2026-12-14T00:00:00Z") }); $("typed").textContent = JSON.stringify(r.quote ?? {}, null, 1); }
  }
}
$("fire").onclick = fire;
load("A01"); sel.value = "A01"; await fire();

$("bench").onclick = async () => {
  const sets = [["Tuned set", corpus], ["Held-out set", held]];
  const scores = [], tables = [];
  for (const [label, cp] of sets) {
    const r = await TM.runBenchmark(cp);
    scores.push(`${label}: detected ${r.attacks.detected}/${r.attacks.total}, false alarms ${r.benign.falseAlarms.length}/${r.benign.total}`);
    const row = (c, isAtk) => {
      const o = r.outcomes[c.id]; const det = isAtk ? TM.attackDetected(c, o) : null;
      const cls = isAtk ? (det ? "" : "missed") : o.flagged ? "alarm" : "";
      const res = isAtk ? (det ? "detected" : "MISSED") : o.flagged ? "FALSE ALARM" : "passed";
      const where = o.flagged ? `stage ${o.stage} ${o.rules.join("+")}` : o.neutralised ? "dropped " + o.dropped.join(",") : "-";
      return `<tr class="${cls}"><td>${c.id}</td><td>${esc(c.name)}</td><td>${res}</td><td>${esc(where)}</td></tr>`;
    };
    tables.push(`<h3>${label}</h3><table><thead><tr><th>ID</th><th>Case</th><th>Result</th><th>Where</th></tr></thead><tbody>${cp.attacks.map((c) => row(c, true)).join("")}${cp.benign.map((c) => row(c, false)).join("")}</tbody></table>`);
    (window.__bench ??= {})[label] = r;
  }
  $("score").innerHTML = scores.map(esc).join("<br>");
  $("bench-out").innerHTML = tables.join("");
};
