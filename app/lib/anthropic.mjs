import { env } from "./env.mjs";

const URL = "https://api.anthropic.com/v1/messages";
const RETRY = new Set([429, 500, 502, 503, 529]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function headers() {
  return {
    "x-api-key": env("ANTHROPIC_API_KEY"),
    "anthropic-version": "2023-06-01",
    "content-type": "application/json",
  };
}

// Running token tally for the whole app, shown in the UI.
export const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, calls: 0 };
function addUsage(u = {}) {
  usage.input += u.input_tokens || 0;
  usage.output += u.output_tokens || 0;
  usage.cacheRead += u.cache_read_input_tokens || 0;
  usage.cacheWrite += u.cache_creation_input_tokens || 0;
  usage.calls += 1;
}

// Z.ai (GLM models) speaks the OpenAI chat format. With ZAI_API_KEY set, councils run there.
export const ZAI = Boolean(env("ZAI_API_KEY"));
export const hasKey = () => Boolean(env("ZAI_API_KEY") || env("ANTHROPIC_API_KEY"));
const ZAI_URL = (env("ZAI_BASE_URL") || "https://api.z.ai/api/paas/v4").replace(/\/+$/, "") + "/chat/completions";
const zaiHeaders = () => ({ authorization: `Bearer ${env("ZAI_API_KEY")}`, "content-type": "application/json" });
// GLM models always think before they answer, and the thinking counts toward the limit.
const zaiTokens = (n) => Math.min(64000, n * 4 + 4000);
function zaiUsage(u = {}) {
  addUsage({ input_tokens: u.prompt_tokens, output_tokens: u.completion_tokens, cache_read_input_tokens: u.prompt_tokens_details?.cached_tokens });
}

async function zaiStream({ model, system, messages, maxTokens, onText }) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(ZAI_URL, {
      method: "POST",
      headers: zaiHeaders(),
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, ...messages], max_tokens: zaiTokens(maxTokens), stream: true, stream_options: { include_usage: true } }),
    });
    if (RETRY.has(res.status)) { await sleep(Math.min(30000, 2000 * 2 ** attempt)); continue; }
    if (!res.ok) throw new Error(`Z.ai ${res.status}: ${(await res.text()).slice(0, 300)}`);
    let text = "";
    let buf = "";
    let use = null;
    const dec = new TextDecoder();
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        let ev;
        try { ev = JSON.parse(line.slice(5)); } catch { continue; }
        if (ev.error) throw new Error(`Z.ai stream error: ${JSON.stringify(ev.error).slice(0, 300)}`);
        const d = ev.choices?.[0]?.delta?.content;
        if (d) { text += d; onText(d); }
        if (ev.usage) use = ev.usage;
      }
    }
    zaiUsage(use || {});
    return text;
  }
  throw new Error("Z.ai API kept refusing after retries");
}

// Z.ai has a JSON mode but does not enforce a schema, so the schema goes in the prompt
// and a reply that does not parse is asked for again.
async function zaiJson({ model, system, prompt, schema, maxTokens }) {
  const ask = `${prompt}\n\nReply with one JSON object and nothing else. It must match this JSON schema exactly, with every required field:\n${JSON.stringify(schema)}`;
  let last = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(ZAI_URL, {
      method: "POST",
      headers: zaiHeaders(),
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: ask }], max_tokens: zaiTokens(maxTokens), response_format: { type: "json_object" } }),
    });
    if (RETRY.has(res.status)) { await sleep(Math.min(30000, 2000 * 2 ** attempt)); continue; }
    if (!res.ok) throw new Error(`Z.ai ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const j = await res.json();
    zaiUsage(j.usage);
    last = j.choices?.[0]?.message?.content || "";
    const a = last.indexOf("{"), b = last.lastIndexOf("}");
    try { return JSON.parse(last.slice(a, b + 1)); } catch { /* ask again */ }
  }
  throw new Error(`Z.ai did not return valid JSON: ${last.slice(0, 200)}`);
}

/** Stream a message; calls onText(delta) as text arrives. Returns the full text. */
export async function stream({ model, system, messages, maxTokens = 2000, onText = () => {} }) {
  if (ZAI) return zaiStream({ model, system, messages, maxTokens, onText });
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(URL, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ model, system, messages, max_tokens: maxTokens, stream: true }),
    });
    if (RETRY.has(res.status)) { await sleep(Math.min(30000, 2000 * 2 ** attempt)); continue; }
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
    let text = "";
    let buf = "";
    const dec = new TextDecoder();
    const finalUsage = {};
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        let ev;
        try { ev = JSON.parse(line.slice(5)); } catch { continue; }
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
          text += ev.delta.text;
          onText(ev.delta.text);
        } else if (ev.type === "message_start") {
          Object.assign(finalUsage, ev.message?.usage || {});
        } else if (ev.type === "message_delta") {
          Object.assign(finalUsage, ev.usage || {});
        } else if (ev.type === "error") {
          throw new Error(`Anthropic stream error: ${JSON.stringify(ev.error).slice(0, 300)}`);
        }
      }
    }
    addUsage(finalUsage);
    return text;
  }
  throw new Error("Anthropic API kept refusing after retries");
}

/** One call with structured JSON output matching `schema`. */
export async function json({ model, system, prompt, schema, maxTokens = 4000 }) {
  if (ZAI) return zaiJson({ model, system, prompt, schema, maxTokens });
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(URL, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        model, system, max_tokens: maxTokens,
        output_config: { format: { type: "json_schema", schema } },
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (RETRY.has(res.status)) { await sleep(Math.min(30000, 2000 * 2 ** attempt)); continue; }
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const j = await res.json();
    addUsage(j.usage);
    if (j.stop_reason === "max_tokens") throw new Error("Chair output hit max_tokens");
    return JSON.parse(j.content.map((b) => b.text || "").join(""));
  }
  throw new Error("Anthropic API kept refusing after retries");
}

// JSON schema helpers
export const S = {
  str: { type: "string" },
  num: { type: "number" },
  int: { type: "integer" },
  bool: { type: "boolean" },
  arr: (items) => ({ type: "array", items }),
  obj: (props) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false }),
  enum: (...v) => ({ type: "string", enum: v }),
};
