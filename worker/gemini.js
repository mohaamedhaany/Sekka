/* سِكّة — فاهمني: Cloudflare Worker صغير بيحوّل جملة عامية لـJSON فلاتر عبر Gemini.
   المفتاح بيتحط كـsecret في الـWorker (GEMINI_API_KEY) — عمره ما يبقى في الريبو ولا في الصفحة.
   بيرجّع فلاتر بس (مفيش نص حر) وكل قيمة بتتحقق ضد ليستة مسموحة قبل ما ترجع للصفحة.
   القيم اللي تحت لازم تفضل متطابقة مع assets/fahemni-parser.js (CITIES / RULES). */

const TRACKS = ['software', 'data', 'design', 'marketing', 'sales', 'finance', 'hr', 'operations', 'engineering', 'support', 'product', 'risk', 'other'];
const LEVELS = ['entry', 'mid', 'senior'];
const KINDS = ['full', 'part', 'contract', 'intern'];
const REMOTES = ['remote', 'onsite'];
const COUNTRIES = ['EG', 'SA', 'AE', 'QA', 'KW', 'BH', 'OM', 'JO'];
const CITIES = ['cairo', 'giza', 'october', 'alex', 'mansoura', 'tanta', 'suez', 'portsaid', 'ismailia', 'asyut', 'minya', 'sohag', 'luxor', 'aswan', 'hurghada', 'sharm', 'northcoast', 'damietta', 'zagazig', 'benisuef', 'fayoum', 'ramadan10', 'sadat', 'riyadh', 'jeddah', 'dammam', 'makkah', 'madinah', 'neom', 'dubai', 'abudhabi', 'sharjah', 'doha', 'kuwait', 'manama', 'muscat', 'amman', 'berlin', 'london', 'amsterdam', 'paris', 'zurich', 'usa'];
const DAYS = ['1', '7', '30'];

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    city: { type: 'STRING', enum: CITIES, nullable: true },
    country: { type: 'ARRAY', items: { type: 'STRING', enum: COUNTRIES }, nullable: true },
    track: { type: 'STRING', enum: TRACKS, nullable: true },
    level: { type: 'STRING', enum: LEVELS, nullable: true },
    kind: { type: 'STRING', enum: KINDS, nullable: true },
    remote: { type: 'STRING', enum: REMOTES, nullable: true },
    travel: { type: 'BOOLEAN', nullable: true },
    days: { type: 'STRING', enum: DAYS, nullable: true },
    payMin: { type: 'INTEGER', nullable: true },
    terms: { type: 'ARRAY', items: { type: 'STRING' }, nullable: true },
    understood: { type: 'BOOLEAN' }
  },
  required: ['understood', 'terms']
};

const PROMPT = `انت بتحوّل جملة بيدور بيها مصري على شغل لفلاتر بحث. الفهرس كله بالإنجليزي (مسميات الوظايف إنجليزي)، فـ"terms" لازم تكون كلمات إنجليزي قصيرة موجودة في مسميات وظايف.

قواعد:
- متخترعش حاجة مش في الجملة. لو الجملة مش فيها مجال أو مكان، سيبهم فاضي.
- "terms": من 0 لـ6 كلمات إنجليزي مفيدة للبحث (مثال: "call center", "accountant", "frontend developer", "receptionist"). ممنوع جُمل طويلة.
- "city": مفتاح مدينة من الليستة بس (زي cairo, dubai, riyadh). "country": كود دولة (EG, SA, AE...).
- "remote" = remote بس لما يقول من البيت/عن بعد/ريموت/أونلاين. "قريبة من البيت" أو "جنبي" أو "قريب" معناها قرب المكان مش شغل عن بعد — متعملهاش remote. "travel" = true لما يطلب فيزا/سفر/نقل سكن.
- "level" = entry لو قال من غير خبرة/مبتدئ/فريش/خريج جديد/لسه متخرج/طالب، senior لو قال خبير/مدير/قديم.
- "payMin" = أقل مرتب بالجنيه لو ذكر رقم صريح (مثال "15 الف" = 15000). لو قال "بفلوس كويس" من غير رقم، سيبها فاضية.
- "understood" = true لو طلّعت أي فلتر مفيد (مجال، مدينة، كلمة بحث، مستوى، نوع دوام، عن بعد، سفر، أو رقم مرتب). false لو مفيش ولا فلتر.
- ممنوع التخمين: لو الجملة عامة أو فيها كلام مش متعلق بالشغل (مرتب، مواصلات، ظروف، كلام عن النفس) من غير أي فلتر واضح، رجّع understood=false وفلاتر فاضية. الفلتر الغلط أسوأ من مفيش فلتر.
- القرب من البيت مفيش له فلتر في الموقع، فلو الجملة كلها عن القرب سيب كل حاجة فاضية.
- ممنوع أي كلام خارج الـJSON.`;

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGIN || 'https://mohaamedhaany.github.io').split(',').map(s => s.trim());
  const ok = allowed.some(a => a === origin) || /^http:\/\/localhost(:\d+)?$/.test(origin || '');
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}
function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
}
function clean(v, list) { return list.indexOf(v) === -1 ? null : v; }
function sanitize(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return null;
  const city = clean(raw.city, CITIES); if (city) out.city = city;
  if (Array.isArray(raw.country)) {
    const codes = raw.country.map(c => clean(c, COUNTRIES)).filter(Boolean).slice(0, 6);
    if (codes.length) out.country = codes;
  }
  const track = clean(raw.track, TRACKS); if (track) out.track = track;
  const level = clean(raw.level, LEVELS); if (level) out.level = level;
  const kind = clean(raw.kind, KINDS); if (kind) out.kind = kind;
  const remote = clean(raw.remote, REMOTES); if (remote) out.remote = remote;
  if (raw.travel === true) out.travel = 'yes';
  const days = clean(raw.days, DAYS); if (days) out.days = days;
  if (typeof raw.payMin === 'number' && raw.payMin >= 2000 && raw.payMin <= 500000) out.payMin = Math.round(raw.payMin);
  if (Array.isArray(raw.terms)) {
    out.terms = raw.terms
      .filter(t => typeof t === 'string')
      .map(t => t.toLowerCase().replace(/[^\p{L}\p{N}+#. -]/gu, '').trim())
      .filter(t => t.length >= 2 && t.length <= 40 && t.split(/\s+/).length <= 3)
      .slice(0, 6);
  }
  if (!out.terms) out.terms = [];
  return out;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = cors(origin, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, headers);
    if (!env.GEMINI_API_KEY) return json({ ok: false, error: 'no_key' }, 500, headers);

    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: 'bad_json' }, 400, headers); }
    const text = String(body && body.text || '').trim();
    if (text.length < 3 || text.length > 280) return json({ ok: false, error: 'length' }, 400, headers);

    const models = String(env.GEMINI_MODELS || 'gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-3-flash-preview').split(',').map(s => s.trim()).filter(Boolean);
    let model = models[0];
    const urlFor = m => 'https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + env.GEMINI_API_KEY;
    const payload = {
      contents: [{ role: 'user', parts: [{ text: PROMPT + '\n\nالجملة: ' + text }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 300, responseMimeType: 'application/json', responseSchema: SCHEMA }
    };
    let r = null;
    for (const m of models) {
      model = m;
      try {
        r = await fetch(urlFor(m), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      } catch (e) {
        return json({ ok: false, error: 'upstream' }, 502, headers);
      }
      // 429 = كوتا الموديل خلصت، 404 = الموديل اتشال — جرّب اللي بعده
      if (r.status === 429 || r.status === 404) continue;
      break;
    }
    if (!r) return json({ ok: false, error: 'upstream' }, 502, headers);
    if (r.status === 429) return json({ ok: false, error: 'rate' }, 429, headers);
    if (!r.ok) return json({ ok: false, error: 'upstream_' + r.status }, 502, headers);

    const d = await r.json();
    const txt = d?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
    let parsed = null;
    try { parsed = JSON.parse(txt); } catch { return json({ ok: false, error: 'parse' }, 502, headers); }
    if (parsed && parsed.understood === false) return json({ ok: true, filters: null, understood: false, model }, 200, headers);
    const filters = sanitize(parsed);
    const hasAny = filters && (filters.terms.length || filters.city || filters.track || filters.country || filters.remote || filters.level || filters.kind || filters.travel || filters.days || filters.payMin);
    if (!hasAny) {
      return json({ ok: true, filters: null, understood: false, model }, 200, headers);
    }
    return json({ ok: true, filters, understood: true, model }, 200, headers);
  }
};
