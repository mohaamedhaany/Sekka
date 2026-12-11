/* سِكّة — مجدول احتياطي على Cloudflare Workers.
   وظيفته الوحيدة: يبعت workflow_dispatch لـupdate.yml لو مجدول GitHub ساكت.
   الـworkflow نفسه فيه بوابة تكرار (٤ ساعات) فمش ممكن يحصل سحب أو كوميت مكرر،
   حتى لو المجدولين اشتغلوا في نفس الدقيقة.

   السر المطلوب: GITHUB_TOKEN — توكن fine-grained جديد، مقصور على ريبو واحد،
   صلاحية Actions: write بس. ممنوع استخدام أي توكن موجود قبل كده.
   النشر والخطوات في docs/cron-fallback.md. */

const REPO = 'mohaamedhaany/Sekka';
const WORKFLOW = 'update.yml';

async function dispatch(env) {
  const token = env.GITHUB_TOKEN;
  if (!token) return { ok: false, reason: 'no GITHUB_TOKEN secret' };
  const res = await fetch(
    `https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'sekka-cron',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main' }),
    },
  );
  return { ok: res.status === 204, status: res.status };
}

export default {
  async scheduled(event, env, ctx) {
    const r = await dispatch(env);
    console.log('cron dispatch', JSON.stringify({ cron: event.cron, ...r }));
  },

  // مفيش واجهة عامة: أي طلب HTTP بيرجّع حالة مختصرة بس، ومفيش تنفيذ من غير cron.
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/health') {
      return new Response('sekka-cron: scheduled only\n', { status: 404 });
    }
    return new Response(
      JSON.stringify({ worker: 'sekka-cron', repo: REPO, workflow: WORKFLOW, hasToken: Boolean(env.GITHUB_TOKEN) }),
      { headers: { 'content-type': 'application/json' } },
    );
  },
};
