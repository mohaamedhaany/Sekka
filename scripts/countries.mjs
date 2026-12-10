// Country resolution shared by the build scripts: maps a free-text place
// (country name, city, or "Remote - EMEA") to an ISO code plus Arabic label.
export const C = {
  EG:['مصر','Egypt'], SA:['السعودية','Saudi Arabia'], AE:['الإمارات','United Arab Emirates'],
  KW:['الكويت','Kuwait'], QA:['قطر','Qatar'], BH:['البحرين','Bahrain'], OM:['عمان','Oman'],
  JO:['الأردن','Jordan'], MA:['المغرب','Morocco'], DZ:['الجزائر','Algeria'], TN:['تونس','Tunisia'],
  LY:['ليبيا','Libya'], SD:['السودان','Sudan'], LB:['لبنان','Lebanon'], IQ:['العراق','Iraq'],
  TR:['تركيا','Turkey'], GB:['بريطانيا','United Kingdom'], IE:['أيرلندا','Ireland'],
  DE:['ألمانيا','Germany'], NL:['هولندا','Netherlands'], FR:['فرنسا','France'], ES:['إسبانيا','Spain'],
  IT:['إيطاليا','Italy'], PT:['البرتغال','Portugal'], PL:['بولندا','Poland'], CZ:['التشيك','Czechia'],
  SK:['سلوفاكيا','Slovakia'], HU:['المجر','Hungary'], RO:['رومانيا','Romania'], BG:['بلغاريا','Bulgaria'],
  GR:['اليونان','Greece'], SE:['السويد','Sweden'], NO:['النرويج','Norway'], DK:['الدنمارك','Denmark'],
  FI:['فنلندا','Finland'], CH:['سويسرا','Switzerland'], AT:['النمسا','Austria'], BE:['بلجيكا','Belgium'],
  LU:['لوكسمبورغ','Luxembourg'], UA:['أوكرانيا','Ukraine'], RS:['صربيا','Serbia'], HR:['كرواتيا','Croatia'],
  SI:['سلوفينيا','Slovenia'], EE:['إستونيا','Estonia'], LV:['لاتفيا','Latvia'], LT:['ليتوانيا','Lithuania'],
  CA:['كندا','Canada'], US:['أمريكا','United States'], AU:['أستراليا','Australia'], NZ:['نيوزيلندا','New Zealand'],
  IN:['الهند','India'], PK:['باكستان','Pakistan'], PH:['الفلبين','Philippines'], SG:['سنغافورة','Singapore'],
  MY:['ماليزيا','Malaysia'], ZA:['جنوب أفريقيا','South Africa'], KE:['كينيا','Kenya'], NG:['نيجيريا','Nigeria'],
  BR:['البرازيل','Brazil'], MX:['المكسيك','Mexico'], AR:['الأرجنتين','Argentina'], CN:['الصين','China'],
  JP:['اليابان','Japan'], KR:['كوريا الجنوبية','South Korea'], IL:['إسرائيل','Israel'], CY:['قبرص','Cyprus'],
  MT:['مالطا','Malta'], RU:['روسيا','Russia'], KZ:['كازاخستان','Kazakhstan'], AM:['أرمينيا','Armenia'],
  GE:['جورجيا','Georgia'], AZ:['أذربيجان','Azerbaijan'], ID:['إندونيسيا','Indonesia'], TH:['تايلاند','Thailand'],
  VN:['فيتنام','Vietnam'], CO:['كولومبيا','Colombia'], CL:['تشيلي','Chile'], PE:['بيرو','Peru']
};
export const ARAB = new Set(['EG','SA','AE','KW','QA','BH','OM','JO','MA','DZ','TN','LY','SD','LB','IQ','PS','YE']);
export const GULF = new Set(['SA','AE','KW','QA','BH','OM']);
export const label = code => (C[code] ? C[code][0] : code);
export const flagUrl = code => (code && code.length === 2 ? `https://flagcdn.com/w20/${code.toLowerCase()}.png` : '');

const NAME_TO_CODE = {};
for (const [code, [, en]] of Object.entries(C)) NAME_TO_CODE[en.toLowerCase()] = code;
Object.assign(NAME_TO_CODE, {
  'usa': 'US', 'u.s.': 'US', 'us': 'US', 'uk': 'GB', 'great britain': 'GB', 'england': 'GB',
  'scotland': 'GB', 'wales': 'GB', 'uae': 'AE', 'emirates': 'AE', 'ksa': 'SA',
  'czech republic': 'CZ', 'holland': 'NL', 'türkiye': 'TR', 'turkiye': 'TR', 'south korea': 'KR',
  'korea': 'KR', 'russia federation': 'RU', 'vietnam': 'VN', 'hong kong': 'CN'
});

const CITY_TO_CODE = {
  cairo: 'EG', giza: 'EG', alexandria: 'EG', maadi: 'EG', 'new cairo': 'EG', heliopolis: 'EG',
  '6th of october': 'EG', suez: 'EG', mansoura: 'EG', tanta: 'EG', ismailia: 'EG', 'port said': 'EG',
  riyadh: 'SA', jeddah: 'SA', dammam: 'SA', khobar: 'SA', neom: 'SA', madinah: 'SA', makkah: 'SA',
  dubai: 'AE', 'abu dhabi': 'AE', sharjah: 'AE', 'al ain': 'AE', ajman: 'AE',
  kuwait: 'KW', doha: 'QA', manama: 'BH', muscat: 'OM', amman: 'JO',
  london: 'GB', manchester: 'GB', dublin: 'IE', berlin: 'DE', munich: 'DE', hamburg: 'DE',
  amsterdam: 'NL', paris: 'FR', madrid: 'ES', barcelona: 'ES', lisbon: 'PT', warsaw: 'PL',
  prague: 'CZ', budapest: 'HU', bucharest: 'RO', sofia: 'BG', athens: 'GR', stockholm: 'SE',
  oslo: 'NO', copenhagen: 'DK', helsinki: 'FI', zurich: 'CH', vienna: 'AT', brussels: 'BE',
  toronto: 'CA', vancouver: 'CA', montreal: 'CA', 'new york': 'US', 'san francisco': 'US',
  austin: 'US', boston: 'US', seattle: 'US', 'tel aviv': 'IL', istanbul: 'TR', nicosia: 'CY',
  sydney: 'AU', melbourne: 'AU', auckland: 'NZ', singapore: 'SG', 'kuala lumpur': 'MY',
  bangalore: 'IN', bengaluru: 'IN', hyderabad: 'IN', 'cape town': 'ZA', nairobi: 'KE', lagos: 'NG'
};

// Returns {code,label,flag} or null. `restrictions` may be an array of place names.
export function resolve(place) {
  if (!place) return null;
  const parts = Array.isArray(place) ? place : [place];
  for (const raw of parts) {
    const t = String(raw || '').toLowerCase().trim();
    if (!t) continue;
    if (/^(worldwide|anywhere|global|remote|emea|europe|africa|mena|middle east|asia)$/.test(t)) continue;
    if (NAME_TO_CODE[t]) return pack(NAME_TO_CODE[t]);
    for (const [name, code] of Object.entries(NAME_TO_CODE)) {
      if (name.length > 3 && t.includes(name)) return pack(code);
    }
    for (const [city, code] of Object.entries(CITY_TO_CODE)) {
      if (t.includes(city)) return pack(code);
    }
  }
  return null;
}

function pack(code) { return { code, label: label(code), flag: flagUrl(code) }; }

export function isWorldwide(place) {
  const s = (Array.isArray(place) ? place.join(' ') : String(place || '')).toLowerCase();
  return /worldwide|anywhere|global|emea|europe|africa|mena|middle east/.test(s) || !s.trim();
}
