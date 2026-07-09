// Re-bake JS-rendered content into static HTML so the page works with JS disabled
// (mail/preview apps strip <script>). Runs the page's own render functions in a
// minimal DOM mock, captures innerHTML, and splices it between known anchors.
const fs = require('fs');
const path = 'Zion & Vegas Itinerary.html';
let html = fs.readFileSync(path, 'utf8');

// --- extract the page <script> body ---
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) throw new Error('no <script> found');
let js = m[1];
// stop before event wiring / init so we only define DATA + render fns
const cut = js.indexOf('/* ════ TABS ════ */');
if (cut === -1) throw new Error('TABS marker not found');
js = js.slice(0, cut);

// --- minimal DOM mock ---
const store = {};
function el(id){ return store[id] || (store[id] = { innerHTML:'', textContent:'', style:{}, hidden:false }); }
const document = {
  getElementById: el,
  querySelector: () => null,
  querySelectorAll: () => [],
  documentElement: { classList: { add(){}, remove(){} } },
};
const localStorage = { getItem: () => null, setItem(){}, removeItem(){} };

// --- run render functions ---
const runner = new Function('document', 'localStorage', js + `
  renderDays(); renderBookings(); renderTips();
`);
runner(document, localStorage);

const OUT = {
  days: store['days-container'].innerHTML,
  bookings: store['bookings-container'].innerHTML,
  tips: store['tips-container'].innerHTML,
};

// --- splice by open tag + trailing anchor (structural, no fragile regex) ---
function splice(open, endAnchor, content){
  const s = html.indexOf(open);
  if (s === -1) throw new Error('open not found: ' + open);
  const innerStart = s + open.length;
  const e = html.indexOf(endAnchor, innerStart);
  if (e === -1) throw new Error('end anchor not found for: ' + open);
  html = html.slice(0, innerStart) + content + html.slice(e);
}

splice('<div class="wrap" id="days-container">', '</div>\n</section>', OUT.days);
splice('<div id="bookings-container">', '</div>\n  </div>\n</section>', OUT.bookings);
splice('<div class="card-ivory" id="tips-container">', '</div>\n    <div class="actions"', OUT.tips);

fs.writeFileSync(path, html);
console.log('baked OK — days:%d bookings:%d tips:%d',
  OUT.days.length, OUT.bookings.length, OUT.tips.length);
