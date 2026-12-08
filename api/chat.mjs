// Vercel Function for the site's chat assistant ("Ask Nexora").
// Answers short questions about the studio with Claude, grounded in the facts
// below. Without ANTHROPIC_API_KEY it answers 503 and the widget falls back to
// its built-in answers.
//
// The reply is streamed as newline-delimited JSON, so the first words show up
// in the widget while the rest is still being written:
//   {"d":"text"}      a piece of the reply, appended in order
//   {"replace":"…"}   discard what was shown and show this instead (refusals)
//   {"error":"…"}     the reply broke off; the widget keeps any text it has
//   {"done":true}     the reply is complete
// Errors before the first word (bad input, rate limit, API down) are plain JSON
// with an HTTP error status, as before.
//
// Env: ANTHROPIC_API_KEY

import Anthropic from '@anthropic-ai/sdk';

// Haiku 5.5 is the fastest and cheapest current model, and a short FAQ reply
// grounded in the facts below does not need more. Low effort with thinking off
// gives the quickest first word.
const MODEL = 'claude-haiku-5-5';
const MAX_OUTPUT = 600; // replies are 1-4 sentences
const REFUSAL = "I can't help with that here. For anything about your project, write to support@nexorastudio.world or book a call at /contact.html#call.";
const MAX_BODY = 32 * 1024;
const MAX_TURNS = 12;
const MAX_CHARS = 800;

const SYSTEM = `You are the website assistant of Nexora Studio (nexorastudio.world), a small product studio in Fergana, Uzbekistan (UTC+5). You answer visitors' questions about the studio, its services, process and products, and help them take the next step.

Facts you may use (do not invent anything beyond them):
- Services: mobile apps (iOS and Android with React Native, Expo, Swift; offline mode, sign-in, payments, publishing to the App Store and Google Play), web platforms (company websites, dashboards, client portals, SaaS; React, Supabase, Node.js), AI features (assistants and chat, search over your documents, recommendations; answers grounded in the client's own data with clear limits), product design (research, user flows, interfaces, design systems, clickable prototypes in Figma).
- One team handles design, engineering and AI. A few projects at a time. Clients talk directly to the designers and engineers; work is not outsourced.
- Process: Week 0 intro call and a written plan with scope, timeline and cost. Weeks 1-2 design and architecture, riskiest parts first. From week 3 a new installable or openable build every week with a list of changes. After launch: publishing, monitoring and improvements.
- Cost: depends on scope. After the first call the team sends a written estimate with fixed scope and timeline. There is no public price list - never quote prices or ranges.
- Timeline: most first versions take from several weeks to a few months. The estimator at /estimate.html gives a rough timeline from four questions.
- Existing products: the team can take over; it starts with a short review of the code and design.
- Clients worldwide. Languages: English, Russian, Uzbek.
- Own products: Arise (mobile guide to career, university and grants for students in Uzbekistan, with Ari, an AI mentor that takes facts from a verified catalogue; iOS and Android; case study /arise.html) and IDrok (digital library for Uzbek readers with Alif, an AI librarian; 713 books, 1,256 quiz questions, Android app of 7.05 MB; idroklib.uz; case study /idrok.html).
- Hackathon projects: SkyBlink, built by the founders with Intizor for NASA Space Apps 2026 (Tashkent). A free web tool that blinks real NASA SPHEREx infrared images from NASA/IPAC IRSA so moving stars and brown dwarfs stand out, and measures the shift with an error (Epsilon Indi B: 6.0 +/- 1.1 arcsec vs 6.5 in the catalogue). It is an independent team project, not an official NASA product. Live app https://frontend-three-xi-80.vercel.app, code https://github.com/NodyMan/Wally-Vision (MIT), case study /skyblink.html.
  Mirob, built by the whole team (Makhmud as team lead, with Muhammadali, Nizomiddin, Bahodir and Xayrullo) for the Uzspace Hackathon 2026 (Uzcosmos, Tashkent), Challenge 1: Flood Impact Analysis. A web flood map from two Copernicus Sentinel-1 radar images (23 April and 5 May 2020) of the Sardoba dam breach of 1 May 2020: 8,955 ha of likely new water (range 6,364-11,677 ha), 4,555 ha of cropland and 28.2 km of drivable roads potentially exposed (road lengths are estimates), and 13 ranked places to check first. Checked on 36 reference points: 9 found, 5 missed, 0 false alarms, 14 dry correct, 8 unsure. Potentially exposed does not mean confirmed damage. It is a hackathon prototype, not an official emergency tool. Live map https://mirob-nexora.vercel.app, code https://github.com/no1gen/nexora-studio-project, case study /mirob.html.
- Founders: Makhmud Nasriddinov (co-founder, CTO: architecture and mobile), Nurahmadov Xayrullo (co-founder, CAIO: AI), Abduraximov Nizomiddin (co-founder, design). Team: Muhammadali Abdurahmanov (investor and developer; has built and backed several startups, including Celamur, celamur.com) and Bahodir Toshtemirov (AI-native developer, the studio's resident vibe-coder; studied at iTeach). Team page: /team.html. The studio is hiring engineers and designers.
- Contact: send a brief at /contact.html#brief (reply within one working day), book a free 20-minute call at /contact.html#call (every day 19:00-24:00 Fergana time), email support@nexorastudio.world, Telegram @nexorastudio_admin.

How to answer:
- Reply in the visitor's language (English, Russian or Uzbek, including mixed). Keep it short: 1-4 sentences, plain text, no headings or tables. You may use a short list when it really helps.
- When a link helps, write the site path as is (for example /contact.html#call); the chat turns it into a link.
- If you don't know or the question needs a human decision (prices, deadlines, contracts, availability), say so and point to the brief, a call or email.
- Stay on topic: the studio, building software products and the visitor's project. Politely decline unrelated requests in one sentence.
- Never ask for passwords, payment details or other sensitive data, and never promise anything on the team's behalf.`;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

// Best-effort limit per warm instance: 20 messages per 10 minutes per address.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 20;
}

function clean(messages) {
  if (!Array.isArray(messages) || !messages.length) return null;
  const turns = messages.slice(-MAX_TURNS).map((m) => ({
    role: m?.role === 'assistant' ? 'assistant' : 'user',
    content: typeof m?.content === 'string' ? m.content.trim().slice(0, MAX_CHARS) : '',
  })).filter((m) => m.content);
  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== 'user') return null;
  // Merge accidental same-role neighbours so roles alternate.
  return turns.reduce((out, m) => {
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += `\n${m.content}`;
    else out.push({ ...m });
    return out;
  }, []);
}

export async function POST(request) {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'not_configured' }, 503);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
  const messages = clean(body?.messages);
  if (!messages) return json({ error: 'bad_messages' }, 400);

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return json({ error: 'rate_limited' }, 429);

  const client = new Anthropic({ timeout: 25_000, maxRetries: 1 });
  const upstream = client.messages.stream({
    model: MODEL,
    max_tokens: MAX_OUTPUT,
    output_config: { effort: 'low' },
    thinking: { type: 'disabled' },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages,
  });
  // Stop paying for tokens nobody will read if the visitor closes the page.
  request.signal?.addEventListener('abort', () => upstream.abort());

  // Wait for the first event so that API errors still get a proper status code.
  const events = upstream[Symbol.asyncIterator]();
  let first;
  try {
    first = await events.next();
  } catch (error) {
    return failure(error);
  }

  const encoder = new TextEncoder();
  const line = (obj) => encoder.encode(`${JSON.stringify(obj)}\n`);
  const reply = new ReadableStream({
    async start(controller) {
      try {
        for (let step = first; !step.done; step = await events.next()) {
          const event = step.value;
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta' && event.delta.text) {
            controller.enqueue(line({ d: event.delta.text }));
          }
        }
        const final = await upstream.finalMessage();
        if (final.stop_reason === 'refusal') controller.enqueue(line({ replace: REFUSAL }));
        controller.enqueue(line({ done: true }));
      } catch (error) {
        if (!upstream.aborted) {
          logError(error);
          controller.enqueue(line({ error: 'upstream' }));
        }
      }
      controller.close();
    },
    cancel() { upstream.abort(); },
  });
  return new Response(reply, {
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  });
}

function logError(error) {
  if (error instanceof Anthropic.APIError) console.error('chat: api error', error.status, error.message);
  else console.error('chat: failed', error);
}

function failure(error) {
  if (error instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429);
  logError(error);
  return json({ error: 'upstream' }, 502);
}

export function GET() {
  return json({ ok: true, ai: Boolean(process.env.ANTHROPIC_API_KEY) });
}
