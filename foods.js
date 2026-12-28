'use strict';
// Protein per 100 g from the USDA table (Standard Reference 28), the lower value where kinds differ.
// [name, other spellings, protein per 100 g, usual portion in grams, extras]
// extras: hi = value when the person says it was cooked (meat) or dry (grains); u = grams for one piece; units = grams for a named unit; low = the recipe varies.
const FOODS = [
  ['חזה עוף', 'עוף|פילה עוף|chicken|chicken breast|סטייק עוף|שיפוד עוף|שיפודי עוף', 22, 150, { hi: 30 }],
  ['פרגית', 'פרגיות|ירך עוף|chicken thigh|סטייק פרגית', 19, 150, { hi: 24 }],
  ['כרעיים', 'כרעי עוף|שוקיים|שוק עוף|שוקי עוף|drumstick|drumsticks|עוף drumstick', 18, 70, { hi: 23, u: 70 }],
  ['כנפיים', 'כנפי עוף|כנף|wings', 17, 150, { hi: 23, u: 30 }],
  ['כבד עוף', 'כבד|כבדים', 16, 120, { hi: 24 }],
  ['שניצל', 'שניצלים|שניצל עוף|schnitzel|נאגטס|נגיסי עוף', 16, 120, { u: 110, low: 1 }],
  ['שווארמה', 'שוורמה|שאורמה|shawarma|גירוס', 20, 120, { low: 1 }],
  ['הודו', 'חזה הודו|סטייק הודו|turkey', 21, 150, { hi: 28 }],
  ['פסטרמה', 'פסטרמה הודו|נקניק הודו|פרוסות הודו', 16, 60, { slice: 15 }],
  ['נקניקיה', 'נקניקיות|נקניקייה', 10, 60, { u: 60 }],
  ['נקניק', 'סלמי', 12, 40, { slice: 10 }],
  ['בשר טחון', 'קציצה|קציצות|קבב|קבבים|ground beef|בקר טחון', 17, 120, { hi: 25, u: 60 }],
  ['המבורגר', 'קציצת המבורגר|burger|hamburger', 17, 120, { hi: 25, low: 1 }],
  ['סטייק', 'אנטריקוט|סינטה|פילה בקר|בקר|steak|רוסטביף|בשר', 21, 180, { hi: 27 }],
  ['כבש', 'טלה|צלעות טלה', 16, 150, { hi: 24 }],
  ['סלמון', 'salmon|פילה סלמון', 20, 150, { hi: 22 }],
  ['סלמון מעושן', 'לקס|lox', 18, 50, {}],
  ['טונה', 'טונה בשמן|טונה במים|טונה סטארקיסט|tuna|פחית טונה', 25, 112, { u: 112, can: 112 }],
  ['סטייק טונה', 'טונה טרייה', 22, 150, {}],
  ['סרדינים', 'סרדין|sardines', 20, 90, { can: 90 }],
  ['דג', 'דגים|אמנון|מושט|דניס|לברק|בקלה|נסיכת הנילוס|פילה דג|טילפיה|fish', 17, 150, { hi: 22 }],
  ['שרימפס', 'חסילונים|shrimp', 13, 100, { hi: 20 }],
  ['ביצה', 'ביצים|ביצה קשה|ביצים קשות|ביצת עין|ביצי עין|egg|eggs', 12.5, 50, { u: 50, grp: 'egg' }],
  ['חביתה', 'ביצה מקושקשת|ביצים מקושקשות|מקושקשת|אומלט|omelette', 10, 110, { u: 55, grp: 'egg', portion: 110 }],
  ['שקשוקה', 'שקשוקת', 6, 250, { low: 1, grp: 'egg' }],
  ['חלבון ביצה', 'חלבוני ביצה|חלבונים|egg white|egg whites', 10.9, 33, { u: 30 }],
  ['קוטג', 'קוטג 5|קוטג 3|קוטג 9|cottage|גבינת קוטג', 10.4, 125, { tub: 250, spoon: 20 }],
  ['גבינה לבנה', 'גבינה לבנה 5|גבינה לבנה 3|גבינה לבנה 9', 9, 60, { tub: 250, spoon: 20 }],
  ['גבינה צהובה', 'גבינת עמק|עמק|גאודה|gouda|צהובה', 23, 28, { slice: 20 }],
  ['מוצרלה', 'mozzarella', 21, 60, { slice: 20 }],
  ['פטה', 'בולגרית|גבינה בולגרית|גבינת פטה|צפתית|גבינה צפתית|feta', 14, 50, {}],
  ['גבינת שמנת', 'שמנת לממרח|cream cheese', 6, 30, { spoon: 15 }],
  ['ריקוטה', 'ricotta', 11, 100, { spoon: 20, tub: 250 }],
  ['פרמזן', 'parmesan', 35, 10, { spoon: 5 }],
  ['יוגורט', 'יוגורט ביו|לבן|אשל|yogurt', 3.4, 150, { tub: 150, u: 150 }],
  ['יוגורט יווני', 'greek yogurt|יווני', 9, 150, { tub: 150, u: 150 }],
  ['יוגורט חלבון', 'מולר פרוטאין|יוגורט פרוטאין|מולר פרוטאין יוגורט|יוגורט מולר פרוטאין', 10, 200, { tub: 200, u: 200, low: 1 }],
  ['חלב', 'כוס חלב|milk', 3.1, 200, { cup: 200 }],
  ['משקה סויה', 'חלב סויה|soy milk', 2.4, 200, { cup: 200 }],
  ['שוקו', 'משקה שוקו', 2.9, 200, { cup: 200 }],
  ['גלידה', 'ice cream', 3.5, 70, { u: 70 }],
  ['אבקת חלבון', 'סקופ חלבון|חלבון מי גבינה|מי גבינה|שייק חלבון|whey|protein powder|אבקת מי גבינה', 66, 30, { scoop: 30, u: 30, low: 1 }],
  ['אורז', 'אורז לבן|אורז מלא|rice', 2.3, 150, { hi: 6.5, cup: 150, spoon: 15 }],
  ['פסטה', 'ספגטי|פנה|מקרוני|אטריות|נודלס|pasta', 5.8, 180, { hi: 13, cup: 140 }],
  ['קוסקוס', 'couscous', 3.7, 150, { hi: 12.7, cup: 150 }],
  ['פתיתים', '', 5, 150, { hi: 12, cup: 150 }],
  ['בורגול', 'bulgur', 3, 150, { hi: 12, cup: 180 }],
  ['קינואה', 'quinoa', 4.4, 150, { hi: 14, cup: 180 }],
  ['שיבולת שועל', 'קוואקר|oats|שיבולת', 13, 40, { cup: 80, spoon: 8 }],
  ['דייסה', 'דייסת קוואקר|דייסת שיבולת שועל|porridge', 2.5, 230, { cup: 230 }],
  ['קורנפלקס', 'דגנים|cornflakes|דגני בוקר', 7.5, 30, { cup: 28 }],
  ['גרנולה', 'granola', 9, 45, { cup: 100, spoon: 10, low: 1 }],
  ['פיתה', 'פיתות|pita', 9, 90, { u: 90 }],
  ['לחם', 'לחם לבן|לחם שחור|לחם מלא|טוסט|bread|חלה', 8.4, 60, { slice: 30, u: 30 }],
  ['לחמנייה', 'לחמניה|לחמניות|באגט|בגט|בייגל', 8.4, 70, { u: 70 }],
  ['טורטייה', 'טורטיה|לאפה|tortilla', 8, 60, { u: 60 }],
  ['מצה', 'מצות', 10, 30, { u: 30 }],
  ['קרואסון', 'croissant', 8, 55, { u: 55 }],
  ['פיצה', 'משולש פיצה|משולשי פיצה|pizza', 10, 100, { slice: 100, u: 100, low: 1 }],
  ['עדשים', 'lentils|מרק עדשים', 9, 150, { hi: 24, cup: 190, spoon: 15 }],
  ['גרגירי חומוס', 'גרגרי חומוס|חומוס גרגירים|chickpeas', 7, 120, { cup: 150, spoon: 15 }],
  ['חומוס', 'סלט חומוס|hummus', 4.8, 60, { spoon: 20, low: 1 }],
  ['שעועית', 'שעועית לבנה|שעועית אדומה|beans', 5.2, 130, { cup: 170, spoon: 15 }],
  ['אדממה', 'edamame', 11, 100, { cup: 150 }],
  ['אפונה', 'peas', 5, 80, { cup: 160 }],
  ['טופו', 'tofu', 8, 100, { u: 100 }],
  ['פלאפל', 'כדורי פלאפל|falafel', 13, 85, { u: 17, low: 1, portion: 85 }],
  ['טחינה', 'טחינה מוכנה|tahini', 6, 30, { spoon: 15, low: 1 }],
  ['טחינה גולמית', '', 17, 15, { spoon: 15 }],
  ['חמאת בוטנים', 'peanut butter', 22, 16, { spoon: 16, tsp: 5 }],
  ['שקדים', 'almonds|שקד', 21, 25, { u: 1.2, portion: 25, handful: 25 }],
  ['אגוזים', 'אגוזי מלך|פקאן|walnuts', 9, 25, { u: 4, portion: 25, handful: 25 }],
  ['קשיו', 'cashews', 18, 25, { u: 1.5, portion: 25, handful: 25 }],
  ['בוטנים', 'peanuts', 24, 25, { u: 1, portion: 25, handful: 25 }],
  ['פיסטוקים', 'פיסטוק', 20, 25, { u: .7, portion: 25, handful: 25 }],
  ['גרעינים', 'גרעיני חמנייה|גרעיני דלעת|פיצוחים', 18, 25, { portion: 25, handful: 25 }],
  ['תפוח אדמה', 'תפוחי אדמה|תפוא|פירה|potato', 1.7, 150, { u: 150 }],
  ['ציפס', 'צ׳יפס|fries|french fries', 2.5, 110, { low: 1 }],
  ['בטטה', 'בטטות|sweet potato', 1.3, 130, { u: 130 }],
  ['תירס', 'קלח תירס|corn', 3, 90, { u: 90, cup: 150 }],
  ['ברוקולי', 'broccoli', 2.3, 90, { cup: 90 }],
  ['כרובית', '', 1.8, 100, { cup: 110 }],
  ['פטריות', 'פטרייה', 3, 70, { cup: 70 }],
  ['סלט', 'סלט ירקות|ירקות|salad', .8, 150, { portion: 150 }],
  ['עגבנייה', 'עגבניה|עגבניות', .8, 100, { u: 100 }],
  ['מלפפון', 'מלפפונים', .6, 80, { u: 80 }],
  ['אבוקדו', 'avocado', 2, 70, { u: 140, portion: 70 }],
  ['בננה', 'בננות|banana', 1, 100, { u: 100 }],
  ['תפוח', 'תפוחים|תפוח עץ|apple', .2, 150, { u: 150 }],
  ['תפוז', 'תפוזים|קלמנטינה|orange', .9, 130, { u: 130 }],
  ['תותים', 'תות', .6, 100, { cup: 150 }],
  ['ענבים', '', .7, 100, { cup: 150 }],
  ['אבטיח', 'מלון', .6, 250, {}],
  ['תמר', 'תמרים', 1.8, 20, { u: 20 }],
  ['שוקולד', 'chocolate', 7, 25, { u: 25 }],
  ['דבש', 'סילאן|ריבה', .3, 15, { spoon: 20 }],
  ['חמאה', 'שמן|שמן זית|מיונז|קטשופ', 0, 10, { spoon: 14 }],
  ['קפה', 'תה|קולה|מים|קולה זירו|בירה|מיץ', 0, 200, { cup: 200, can: 330 }],
  ['קראנץ קראנץ רויאל', 'קראנצ קראנץ רויאל מקדונלדס|קראנצי קראנץ רויאל|קראנץ קראנץ רויאל של מקדונלדס|קראנץ קראנץ רויאל מקדונלדס', 9.4, 403, { u: 403 }]
];

const foodParser = (() => {
  // Same spelling for final letters, geresh and quotes, so "קראנצ׳" and "קראנץ" meet.
  const FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const norm = s => String(s).toLowerCase().replace(/[׳'’`"״”“]/g, '').replace(/[ךםןףץ]/g, c => FINAL[c]).replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)([א-תa-z%])/g, '$1 $2').replace(/([א-תa-z])(\d)/g, '$1 $2').replace(/%/g, ' ').replace(/[־\-–/()]/g, ' ').replace(/\s+/g, ' ').trim();
  const index = new Map(); let longest = 1;
  for (const f of FOODS) for (const a of [f[0], ...f[1].split('|')]) { const k = norm(a); if (!k) continue; if (!index.has(k)) index.set(k, f); longest = Math.max(longest, k.split(' ').length); }
  const table = o => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => v.split(' ').map(w => [norm(w), isNaN(k) ? k : +k])));
  const NUMS = table({ 1: 'אחד אחת one', 2: 'שני שתי שניים שתיים two', 3: 'שלוש שלושה three', 4: 'ארבע ארבעה four', 5: 'חמש חמישה five', 6: 'שש שישה', 7: 'שבע שבעה', 8: 'שמונה', 9: 'תשע תשעה', 10: 'עשר עשרה', .5: 'חצי half', .25: 'רבע' });
  const UNITS = table({ g: 'גרם גרמים גר ג g gr gram grams', kg: 'קג קילו קילוגרם kg', ml: 'מל ml', l: 'ליטר', cup: 'כוס כוסות cup cups', spoon: 'כף כפות', tsp: 'כפית כפיות', slice: 'פרוסה פרוסות פרוסת משולש משולשים slice slices', can: 'פחית פחיות קופסה קופסת קופסא קופסאות can', tub: 'גביע גביעים', scoop: 'סקופ סקופים scoop', handful: 'חופן', portion: 'מנה מנת מנות צלחת צלחות קערה קערת חבילה', u: 'יחידה יחידות חתיכה חתיכות' });
  const LABEL = { cup: ['כוס', 'כוסות'], spoon: ['כף', 'כפות'], tsp: ['כפית', 'כפיות'], slice: ['פרוסה', 'פרוסות'], can: ['פחית', 'פחיות'], tub: ['גביע', 'גביעים'], scoop: ['סקופ', 'סקופים'], handful: ['חופן', 'חופנים'], portion: ['מנה', 'מנות'], u: ['יחידה', 'יחידות'] };
  const BASE = { cup: 200, spoon: 15, tsp: 5, can: 330, tub: 150, scoop: 30, handful: 25 };
  const COOKED = new Set('מבושל מבושלת מבושלים צלוי צלויה צלויים בגריל גריל בתנור אפוי אפויה מטוגן מטוגנת אחרי בישול cooked grilled'.split(' ').map(norm));
  const DRY = new Set('יבש יבשה יבשים לפני בישול dry'.split(' ').map(norm)), VEGAN = new Set('טבעוני טבעונית טבעוניים צמחי צמחית צמחוני צמחונית צמחוניים תירס סויה vegan'.split(' ').map(norm));
  const FILL = new Set('של עם גם אכלתי שתיתי היה עוד בערך כ קטן קטנה קטנים גדול גדולה גדולים אחרי לפני בישול ליד מ מן את'.split(' ').map(norm));
  const GRAIN = new Set(['אורז', 'פסטה', 'קוסקוס', 'פתיתים', 'בורגול', 'קינואה', 'עדשים']), MEAT = new Set(['שניצל', 'המבורגר', 'נקניקיה', 'נקניק', 'בשר טחון', 'סטייק', 'שווארמה', 'חזה עוף', 'פסטרמה']);
  const r1 = n => Math.round(n * 10) / 10;

  // The food that starts at word i, longest name first. A one-letter prefix (ו, ה, ב) may be attached.
  function foodAt(w, i) {
    for (let n = Math.min(longest, w.length - i); n; n--) {
      const s = w.slice(i, i + n).join(' '), f = index.get(s) || (/^[והב][א-ת]{2}/.test(s) && index.get(s.slice(1)));
      if (f) return { f, n };
    }
  }
  const numAt = t => /^\d+(\.\d+)?$/.test(t) ? +t : NUMS[t] ?? (/^[ומ]/.test(t) ? NUMS[t.slice(1)] : undefined);
  const unitAt = t => UNITS[t] ?? (/^[וב]/.test(t) ? UNITS[t.slice(1)] : undefined);

  // One phrase per food: commas, plus signs, "עם", and a "ו" that is glued to a number, a unit or a food.
  function split(text) {
    const out = [];
    for (const part of String(text).split(/[,;+\n]|(?<=\D)\.(?=\s|$)/)) {
      const words = part.trim().split(/\s+/).filter(Boolean); let cur = [];
      const cutHere = i => { const t = norm(words[i]); if (t === 'עמ' || t === 'and' || t === 'with') return 'drop'; if (!/^ו/.test(t) || t.length < 3 || !cur.length || NUMS[t.slice(1)] < 1) return ''; const rest = [t.slice(1), ...words.slice(i + 1).map(norm)]; return NUMS[rest[0]] != null || UNITS[rest[0]] || index.has(rest[0]) || foodAt(rest, 0) ? 'strip' : ''; };
      words.forEach((x, i) => { const c = cutHere(i); if (c) { if (cur.length) out.push(cur.join(' ')); cur = c === 'strip' ? [x.slice(1)] : []; } else cur.push(x); });
      if (cur.length) out.push(cur.join(' '));
    }
    return out;
  }

  function read(raw, known) {
    // "20 גרם חלבון" is the answer itself, unless it goes on to name a powder.
    const said = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:גרם|גר[׳']|ג[׳']|g)\s*(?:של\s+)?(?:חלבון|protein)(?!\s*(?:מי|ביצה))/i);
    if (said) return [{ n: raw.replace(said[0], ' ').replace(/\s+/g, ' ').trim() || 'חלבון', q: '', g: r1(+said[1].replace(',', '.')) }];
    const w = norm(raw).split(' ').filter(Boolean), src = raw.split(/\s+/), foods = [], left = []; let count = null, unit = null, cooked = false, dry = false, vegan = false;
    for (let i = 0; i < w.length;) {
      const t = w[i], n = numAt(t), u = unitAt(t), hit = foodAt(w, i);
      if (hit && !(u && hit.n === 1)) { foods.push(hit.f); i += hit.n; continue; }
      if (n != null) { count = count == null ? (unit && n < 1 && /^ו/.test(t) ? 1 + n : n) : n < 1 ? (/^ו/.test(t) ? count + n : count * n) : count; i++; continue; }
      if (u) { unit ??= u; i++; continue; }
      if (COOKED.has(t)) cooked = true; if (DRY.has(t)) dry = true; if (VEGAN.has(t)) vegan = true;
      if (!FILL.has(t) && !COOKED.has(t) && !DRY.has(t)) left.push(t);
      i++;
    }
    if (/לפני\s+בישול/.test(raw)) { cooked = false; dry = true; } if (/אחרי\s+בישול/.test(raw)) { cooked = true; dry = false; }
    const bare = src.filter(x => { const t = norm(x).split(' '); return !t.every(y => numAt(y) != null || unitAt(y) || y !== 'של' && FILL.has(y)); }).join(' ').replace(/^של /, '') || raw.trim();
    // A food the person once entered or corrected by hand wins over the table.
    const mine = known(norm(bare)), inGrams = unit === 'g' || unit === 'ml' ? count ?? 1 : unit === 'kg' || unit === 'l' ? (count ?? 1) * 1000 : unit == null && count >= 20 ? count : null;
    if (mine && (mine.own || !foods.length)) {
      const was = parseFloat((String(mine.q || '').match(/(\d+(?:\.\d+)?)\s*(?:גרם|מ״ל)/) || [])[1]);
      if (inGrams != null && was) return [{ n: mine.n, q: `${r1(inGrams)} גרם`, g: Math.floor(mine.g * inGrams / was + 1e-6), own: true }];
      if (inGrams == null && (count == null || count === 1)) return [{ n: mine.n, q: mine.q || '', g: mine.g, own: true }];
    }
    if (!foods.length || vegan && foods.some(f => MEAT.has(f[0]))) return null;
    const seen = new Set();
    return foods.filter(f => { const k = f[4].grp || f[0]; return !seen.has(k) && seen.add(k); }).map((f, i) => {
      const [name, , per, usual, x] = f, first = i === 0; let g, q, guess = !!x.low;
      if (!first || count == null && unit == null) { g = x.portion || usual; q = `כ־${Math.round(g)} גרם`; guess = true; }
      else if (inGrams != null) { g = inGrams; q = unit === 'ml' || unit === 'l' ? `${r1(g)} מ״ל` : `${r1(g)} גרם`; if (name === 'טונה' && g % 160 === 0) { g = g / 160 * 112; q = `${r1(g)} גרם מסונן`; } }
      else {
        const n = count ?? 1, k = unit || 'u', one = k === 'portion' ? x.portion || usual : x[k] ?? (k === 'u' || k === 'slice' ? x.u ?? usual : k === 'can' || k === 'tub' ? usual : BASE[k]);
        g = n * one; guess = true; const l = LABEL[k]; q = `${n === .5 ? 'חצי ' + l[0] : n === .25 ? 'רבע ' + l[0] : n === 1 ? l[0] + (['cup', 'spoon', 'tsp', 'slice', 'can', 'portion', 'u'].includes(k) ? ' אחת' : ' אחד') : n + ' ' + l[1]}, כ־${Math.round(g)} גרם`;
      }
      const rate = x.hi && (GRAIN.has(name) ? dry && first : cooked && first) ? x.hi : per;
      return { n: foods.length === 1 ? bare : name, q, g: Math.floor(g * rate / 100 + 1e-6), ...(guess ? { low: true } : {}) };
    });
  }
  return {
    norm,
    // known(name) gives an earlier entry with that name. Returns the foods it could work out and the phrases it could not.
    parse(text, known = () => null) {
      const items = [], unknown = [];
      for (const s of split(text)) { const r = read(s, known); if (r) items.push(...r); else unknown.push(s.trim()); }
      return { items, unknown };
    }
  };
})();
if (typeof module !== 'undefined') module.exports = { FOODS, foodParser };
