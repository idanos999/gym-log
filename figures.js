// Small still drawings of a person doing each exercise, on a 64x64 grid.
// h: head centre, b: body lines, e: equipment lines, p: weight plates [x, y, r], k: words that match a name.
const FIGS = {
  incline: { n: 'לחיצה בשיפוע', h: [15,21], b: 'M20 28L34 44L47 42L50 56M22 30L33 27L34 15', e: 'M14 30L32 50H46M32 50V58', p: [[34,13,7]], k: 'incline|חזה עליון|שיפוע עליון|שיפוע חיובי' },
  bench: { n: 'לחיצת חזה', h: [10,37], b: 'M17 39H40L51 41L52 56M22 38L30 29L25 18', e: 'M8 45H44M15 45V57M38 45V57', p: [[25,15,8]], k: 'bench|chest press|flat|d(umb)?b(ell)? press|בנץ|לחיצת חזה|floor press|decline' },
  ohtri: { n: 'פשיטת מרפק מעל הראש', h: [28,21], b: 'M28 28V43L24 58M28 43L34 58M28 29L36 14L22 9', e: 'M18 5V14', p: [[18,9.5,4.5]], k: 'overhead (tricep|ext)|tricep.*ext|skull|french|צרפתית|מעל הראש' },
  shpress: { n: 'לחיצת כתפיים', h: [32,20], b: 'M20 9L18 24L32 29L46 24L44 9M32 29V44L26 59M32 44L38 59', e: 'M4 9H60M10 2V16M54 2V16', k: 'shoulder press|overhead press|military|ohp|arnold|לחיצת כתפ|לחיצה צבאית' },
  latraise: { n: 'הרחקת כתפיים', h: [32,13], b: 'M11 25L32 23L53 25M32 21V41L26 58M32 41L38 58', e: 'M8 19V31M56 19V31', k: 'lateral|side raise|front raise|הרחק|הרמה צד|הרמות צד|כנפיים' },
  fly: { n: 'פרפר', h: [32,16], b: 'M32 24V44L26 59M32 44L38 59M28 37L17 31L32 25L47 31L36 37', e: 'M5 4V60M59 4V60M5 10L28 37M59 10L36 37', k: 'fly|flye|pec|crossover|cross over|פרפר|קרוס' },
  pushdown: { n: 'פשיטת מרפק בכבל', h: [22,14], b: 'M22 21V41L18 59M22 41L29 59M22 23L23 35L37 38', e: 'M56 60V5H38V34M33 38H43', k: 'pushdown|push down|tricep|טרייספס|יד אחורית|פשיטת מרפק' },
  dip: { n: 'מקבילים', h: [32,12], b: 'M16 34L19 22L32 21L45 22L48 34M32 21V41L27 52L35 58M32 41L36 50', e: 'M10 35H22M42 35H54M16 35V60M48 35V60', k: 'dip|מקבילים' },
  pushup: { n: 'שכיבות סמיכה', h: [10,31], b: 'M17 34L54 50M20 35L18 52', e: 'M5 55H59', k: 'push.?up|press.?up|שכיבות סמיכה|שכיבות שמיכה' },
  pulldown: { n: 'פולי עליון', h: [32,20], b: 'M15 12L20 26L32 29L44 26L49 12M32 28V45L22 47V60M32 45L42 47V60', e: 'M32 2V8M8 15L15 10H49L56 15M20 52H44', k: 'pull.?down|pull.?over|\\blats?\\b|פולי עליון|משיכת פולי' },
  pullup: { n: 'מתח', h: [32,17], b: 'M17 7L21 22L32 26L43 22L47 7M32 25V42L27 58M32 42L37 58', e: 'M4 6H60', k: 'pull.?up|chin.?up|^מתח| מתח' },
  facepull: { n: 'פייס פול', h: [20,15], b: 'M20 22V42L16 59M20 42L27 59M21 24L33 26L31 14', e: 'M57 4V60M57 14H28', k: 'פרפר (הפוך|אחורי)|face.?pull|rear delt|reverse (fly|pec|cable)|כתף אחורית|פייס' },
  bentrow: { n: 'חתירה בהטיה', h: [12,24], b: 'M18 28L40 34L34 46L38 58M23 30L30 38L26 47', e: 'M5 59H59', p: [[25,48,8]], k: 'bent|טי.?בר|barbell row|dumbbell row|t.?bar|pendlay|חתירה בהטי|חתירה במוט|חתירת מוט|חתירה עם מוט' },
  row: { n: 'חתירה בישיבה', h: [21,18], b: 'M21 25V47L36 40L49 48M21 28L26 38L38 33', e: 'M8 51H36M20 51V60M52 38V56M38 33H58M58 4V60', k: 'row|חתירה' },
  curl: { n: 'כפיפת מרפק', h: [26,13], b: 'M26 20V41L22 59M26 41L33 59M26 23L26 37L40 28', e: '', p: [[43,26,6]], k: 'curl|bicep|preacher|hammer(?! strength)|בייספס|ביספס|יד קדמית|כפיפת מרפק|כפיפות מרפק|פטיש' },
  rdl: { n: 'דדליפט רומני', h: [9,25], b: 'M16 28L41 27L38 42L39 58M20 28L24 46', e: 'M5 59H59', p: [[25,48,7]], k: 'rdl|romanian|back ext|hyper|stiff|רומני|good ?morning' },
  deadlift: { n: 'דדליפט', h: [17,15], b: 'M21 22L38 37L30 47L34 58M24 25L25 48', e: 'M5 59H59', p: [[25,50,8]], k: 'deadlift|דדליפט|דד ליפט' },
  legpress: { n: 'לחיצת רגליים', h: [10,28], b: 'M14 35L24 51L32 35L46 26M16 38L23 44', e: 'M5 37L19 57H34M38 14L54 38M46 26L56 19', p: [[57,18,5]], k: 'leg press|לחיצת רגל|hack|לחיצות רגל' },
  legext: { n: 'פשיטת ברך', h: [21,14], b: 'M21 21V41H38L53 33M22 24L26 35L32 37', e: 'M12 20L14 46H37M26 46V60M14 60H38', p: [[52,28,4]], k: 'leg ext|knee ext|quad|פשיטת ברך|פשיט(ת|ות) ברכ|פשיטת רגל|פשיטות ברך' },
  legcurl: { n: 'כפיפת ברך', h: [9,34], b: 'M16 38H45L51 21M18 38L15 50', e: 'M12 44H48M20 44V58M42 44V58', p: [[46,21,4]], k: 'leg curl|hamstring|כפיפת ברך|כפיפ[הו]?ת? ברכ|כפיפות ברכ|כפיפת רגל|כפיפות ברך|המסטרינג' },
  lunge: { n: 'לאנג׳', h: [29,10], b: 'M29 17V35L44 39V57M29 35L23 50L9 56M29 20L31 34', e: 'M5 60H59M25 37H37', p: [[31,37,3.5]], k: 'lunge|split|step.?up|bulgarian|לאנג|מכרע|בולגרי' },
  calf: { n: 'הרמת עקבים', h: [30,11], b: 'M30 18V36L29 49L36 53M30 21L38 28L33 18', e: 'M34 56H54V61M12 42V26M7 31L12 26L17 31', p: [[25,20,6]], k: 'calf|calves|תאומים|עקבים|שוק' },
  hip: { n: 'היפ ת׳ראסט', h: [11,27], b: 'M17 32H39L49 36V57M20 33L30 30', e: 'M5 39H22M9 39V58M18 39V58M30 59H58', p: [[37,25,7]], k: 'hip thrust|glute|bridge|ת.?ראסט|ישבן|גשר' },
  squat: { n: 'סקוואט', h: [31,11], b: 'M26 18L19 39L40 38L33 57M26 20L35 27L27 18', e: 'M12 60H54', p: [[23,18,7]], k: 'squat|סקוו?אט|סקווט' },
  abs: { n: 'בטן', h: [17,30], b: 'M22 36L32 53L44 37L52 54M23 38L36 40', e: 'M5 57H59', k: 'crunch|sit.?up|abs|plank|core|בטן|כפיפות|פלאנק' },
  shrug: { n: 'משיכת כתפיים', h: [32,13], b: 'M18 42L20 23H44L46 42M32 21V42L27 59M32 42L37 59', e: 'M11 43H25M39 43H53M6 26V12M2 16L6 12L10 16M58 26V12M54 16L58 12L62 16', k: 'shrug|טרפז|משיכת כתפ' },
  other: { n: 'כללי', h: [32,12], b: 'M17 38L21 24L32 21L43 24L47 38M32 20V41L26 59M32 41L38 59', e: 'M10 40H24M40 40H54M10 35V45M24 35V45M40 35V45M54 35V45', k: '$^' }
};
// Checked in order, most specific first, so "leg curl" is not taken for a biceps curl.
const FIG_ORDER = ['pushup','legpress','legext','legcurl','calf','ohtri','facepull','rdl','hip','lunge','incline','fly','shpress','latraise','shrug','dip','pushdown','bench','pulldown','pullup','bentrow','row','deadlift','squat','curl','abs'];
const guessFig = name => FIG_ORDER.find(id => new RegExp(FIGS[id].k, 'i').test(name.trim() + ' ')) || 'other';
// The muscle each drawing works, so a workout's list can keep them together.
const MUSCLE = Object.fromEntries(Object.entries({
  chest: 'incline bench fly pushup dip', shoulders: 'shpress latraise facepull shrug', triceps: 'ohtri pushdown', biceps: 'curl',
  back: 'pulldown pullup bentrow row deadlift', quads: 'squat legpress legext lunge', hams: 'rdl legcurl hip', calves: 'calf', core: 'abs'
}).flatMap(([m, ids]) => ids.split(' ').map(id => [id, m])));
// Names that mean forearms, whatever drawing was picked: a wrist curl is not a biceps exercise.
const FOREARM = /(^|\s)[הל]?אמ(ה|ות)(?=\s|$)|שורש(י)? (כף|היד|יד|כפ)|שורשי? כפות|פרק(י)? (כף )?ה?יד|זרוע תחתונה|forearm|wrist|reverse curl|gripper|finger curl/i;
// An exercise belongs to the group chosen by hand, else to what its name says, else to what its drawing works.
const MUSCLES = { chest: 'חזה', back: 'גב', shoulders: 'כתפיים', biceps: 'יד קדמית', triceps: 'יד אחורית', forearms: 'אמות', quads: 'ירך קדמית', hams: 'ירך אחורית וישבן', calves: 'תאומים', core: 'בטן', other: 'אחר' };
const muscleOf = (name, fig, chosen) => MUSCLES[chosen] ? chosen : FOREARM.test(name) ? 'forearms' : MUSCLE[fig] || WORDS.find(([, w]) => w.test(name))?.[0] || 'other';
// For names no drawing matches but that say the muscle outright.
const WORDS = [['core', /הרמ(ת|ות) (ברכיי?ם|רגל)|leg raise|knee raise/i], ['back', /פול.?אובר|פולי (אמצעי|תחתון)/], ['triceps', /תלת.?ראשי/], ['biceps', /דו.?ראשי|זרוע/], ['chest', /חזה|chest|\bpec/i], ['shoulders', /כתפ|כתף|shoulder|delt/i], ['back', /(^|\s)[הל]?גב(י|\s|$)|רחב גבי|\bback\b|\blats?\b/i], ['hams', /ישבן|עכוז|ירך אחורי|glute/i], ['quads', /רגליי?ם|ירך|ארבע.?ראשי|\blegs?\b/i], ['core', /ליבה|אלכסונ|oblique/i]];
// Ways to train the same thing, offered when adding to an exercise's list.
const by = (n, ...ways) => ways.map(w => `${n} ${w}`);
const PRESS = ['במוט', 'במשקולות', 'במכונה', 'בסמית׳'], ROWS = by('חתירה', 'במוט', 'במשקולת', 'בכבל', 'במכונה'), LATS = ['פולי עליון באחיזה רחבה', 'פולי עליון באחיזה צרה', 'מתח', 'מתח במכונת עזר'], SQUATS = [...by('סקוואט', 'במוט', 'בסמית׳', 'במכונה'), 'האק סקוואט', 'לחיצת רגליים'];
const IDEAS = {
  incline: by('לחיצת חזה עליון', ...PRESS), bench: by('לחיצת חזה', ...PRESS), fly: by('פרפר', 'במכונה', 'בכבלים', 'במשקולות'), dip: ['מקבילים', 'מקבילים במכונה', 'שכיבות סמיכה'], pushup: ['שכיבות סמיכה', 'מקבילים'],
  shpress: by('לחיצת כתפיים', ...PRESS), latraise: by('הרחקת כתפיים', 'במשקולות', 'בכבל', 'במכונה'), facepull: ['פייס פול', 'פרפר הפוך במכונה', 'כתף אחורית במשקולות'], shrug: by('משיכת כתפיים', 'במשקולות', 'במוט'),
  ohtri: [...by('פשיטת מרפק מעל הראש', 'בכבל', 'במשקולת'), 'לחיצה צרפתית במוט'], pushdown: by('פשיטת מרפק', 'בכבל עם חבל', 'בכבל עם מוט', 'בכבל ביד אחת'), curl: [...by('כפיפת מרפק', 'במשקולות', 'במוט', 'בכבל', 'במכונה'), 'פטישים'],
  pulldown: LATS, pullup: LATS, bentrow: ROWS, row: ROWS, deadlift: ['דדליפט במוט', 'דדליפט סומו'], squat: SQUATS, legpress: SQUATS, legext: by('פשיטת ברך', 'במכונה', 'ברגל אחת'), lunge: ['לאנג׳ במשקולות', 'לאנג׳ בסמית׳', 'סקוואט בולגרי'],
  rdl: by('דדליפט רומני', 'במוט', 'במשקולות', 'בסמית׳'), legcurl: by('כפיפת ברך', 'בישיבה', 'בשכיבה'), hip: by('היפ ת׳ראסט', 'במוט', 'במכונה', 'בסמית׳'), calf: by('הרמת עקבים', 'בעמידה', 'בישיבה', 'בסמית׳'), abs: ['כפיפות בטן', 'כפיפות בטן בכבל', 'פלאנק'],
  forearms: by('כפיפת שורש כף היד', 'במשקולות', 'במוט', 'בכבל')
};
const ideasFor = e => (e.mus === 'forearms' ? IDEAS.forearms : MUSCLE[e.fig] === e.mus ? IDEAS[e.fig] : null) || [];
const modeOf = name => /בכבל|במכונה|פולי/.test(name) ? 'stack' : /^מתח|^מקבילים|^שכיבות|^פלאנק|^כפיפות בטן$/.test(name) ? 'body' : 'side';
const drawFig = id => {
  const f = FIGS[id] || FIGS.other;
  return `<svg class="fig" viewBox="0 0 64 64" aria-hidden="true"><path class="eq" d="${f.e || 'M0 0'}"/><path class="man" d="${f.b}"/><circle class="head" cx="${f.h[0]}" cy="${f.h[1]}" r="5.5"/>${(f.p || []).map(([x, y, r]) => `<circle class="plate" cx="${x}" cy="${y}" r="${r}"/>`).join('')}</svg>`;
};
