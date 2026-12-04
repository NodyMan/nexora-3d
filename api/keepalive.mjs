// Daily keep-alive for the booking backend. Supabase pauses free projects after
// about a week without activity, which breaks call booking on the contact page.
// A Vercel cron (see "crons" in vercel.json) calls this once a day; it asks the
// booking API for free times, which reads the database and counts as activity.

const SLOTS_URL = 'https://jsjxklslickhahyuajcc.supabase.co/functions/v1/app/api/booking/slots';

export async function GET() {
  const started = Date.now();
  let status = 0;
  let ok = false;
  try {
    const res = await fetch(SLOTS_URL, {
      headers: { 'user-agent': 'nexora-keepalive/1.0' },
      signal: AbortSignal.timeout(20000),
    });
    status = res.status;
    ok = res.ok;
    await res.arrayBuffer();
  } catch (err) {
    console.error('keepalive: request failed', err?.message || err);
  }
  if (!ok) console.error('keepalive: booking backend answered', status);
  return new Response(JSON.stringify({ ok, status, ms: Date.now() - started }), {
    status: ok ? 200 : 502,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
