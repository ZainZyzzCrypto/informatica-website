const $ = (selector, root = document) => root.querySelector(selector);
const main = $('#main');
const STORAGE_KEY = 'natura-progress-v1';
const defaultProgress = () => ({ completed: [], discovered: [], bestQuiz: 0, quizPlayed: false });
let progress = defaultProgress();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && Array.isArray(saved.completed) && Array.isArray(saved.discovered)) {
    progress = { completed: [...new Set(saved.completed.filter(id => typeof id === 'string'))], discovered: [...new Set(saved.discovered.filter(id => NATURA.animals.some(a => a.id === id)))], bestQuiz: Math.max(0, Math.min(10, Number(saved.bestQuiz) || 0)), quizPlayed: Boolean(saved.quizPlayed) };
  }
} catch {}
let quiz = { index: 0, answers: [], finished: false };
let mapContinent = 'All';
let toastTimeout;

const icons = {
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>', diagonal:'<path d="M6 18 18 6M6 6h12v12"/>',
  leaf:'<path d="M20 4C9 2 3 8 5 15c2 7 12 6 15-1 2-4 0-7 0-10ZM4 21 16 9m-6 6-1-5"/>',
  tree:'<path d="m12 3-6 7h3l-5 6h7v5h2v-5h7l-5-6h3l-6-7Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>',
  waves:'<path d="M2 6c3-4 5 4 8 0s5 4 8 0 3 0 4 0M2 12c3-4 5 4 8 0s5 4 8 0 3 0 4 0M2 18c3-4 5 4 8 0s5 4 8 0 3 0 4 0"/>',
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5 5-3Z"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  chat:'<path d="M21 11a9 9 0 0 1-9 9 9 9 0 0 1-4-1l-5 2 1-5a9 9 0 1 1 17-5Z"/><path d="M8 10h8m-8 4h5"/>',
  refresh:'<path d="M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5m-4 8a8 8 0 0 0 14 3l3-3m0 5v-5h-5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star:'<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/>',
  shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  book:'<path d="M12 5v16M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2V4Z"/>',
  bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-7l0-7Z"/>'
};
function icon(name, cls = '') { return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.leaf}</svg>`; }
function escapeHTML(value) { return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
function photoCredits() {
  return `<div class="photo-credits"><h3>Behind the photographs.</h3><p>Thank you to the photographers who bring wildlife into focus. Images are resized for this website; Wikimedia images retain their stated licenses.</p><div>${(NATURA.photoCredits || []).map(c=>`<article><a href="${escapeHTML(c.source)}" target="_blank" rel="noopener noreferrer">${escapeHTML(c.file.replace('.jpg','').replace(/^./,char=>char.toUpperCase()))} ${icon('diagonal')}</a><span>${escapeHTML(c.author)}</span>${c.licenseUrl?`<a class="credit-license" href="${escapeHTML(c.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(c.license)}</a>`:`<span>${escapeHTML(c.license)}</span>`}</article>`).join('')}</div></div>`;
}
function imageFor(animal) { return `assets/${animal.image}.jpg`; }
function statusClass(status) { return status.startsWith('Critically') ? 'critical' : status === 'Endangered' ? 'endangered' : 'vulnerable'; }
function statusBadge(animal) { return `<span class="status ${statusClass(animal.status)}"><span></span>${animal.status}</span>`; }
function animalCard(animal, index = 0) {
  return `<article class="animal-card reveal" style="--delay:${index % 3 * 70}ms"><a href="#/animal/${animal.id}" class="animal-image" aria-label="Discover the ${animal.name}"><img src="${imageFor(animal)}" alt="${animal.name}" loading="lazy" style="object-position:${animal.position || 'center'}">${statusBadge(animal)}<span class="image-arrow">${icon('diagonal')}</span></a><div class="animal-card-body"><span class="card-location">${icon('pin')}${animal.continents.length > 2 ? 'Oceans worldwide' : animal.continents.join(' · ')}</span><h3><a href="#/animal/${animal.id}">${animal.name}</a></h3><p>${animal.summary}</p><a class="text-link" href="#/animal/${animal.id}">Meet the ${animal.name.toLowerCase()} ${icon('arrow')}</a></div></article>`;
}
function xpTotal() {
  let total = 0;
  for (const id of progress.completed) {
    const challenge = NATURA.challenges.find(c => c.id === id);
    if (challenge) total += challenge.xp;
    else if (NATURA.animals.some(a => [0,1,2].some(n => `animal-${a.id}-${n}` === id))) total += 25;
  }
  return total;
}
function levelInfo() {
  const levels = ['Explorer','Wildlife Friend','Protector','Guardian','Wildlife Hero'];
  const xp = xpTotal(), index = Math.min(4, Math.floor(xp / 200));
  return { name:levels[index], number:index + 1, xp, next:(index + 1) * 200, percent:index === 4 ? 100 : (xp % 200) / 2 };
}
function saveProgress() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); }
  catch { toast('Your progress is available for this visit. Browser storage is unavailable.'); }
  $('#header-xp').textContent = `${xpTotal()} XP`;
}
function toast(message) {
  const el = $('.toast'); el.textContent = message; el.classList.add('visible');
  clearTimeout(toastTimeout); toastTimeout = setTimeout(() => el.classList.remove('visible'), 3500);
}
function pageIntro(tag, title, text) { return `<section class="page-intro container"><div class="eyebrow">${icon('leaf')} ${tag}</div><h1>${title}</h1><p>${text}</p></section>`; }
function factCard(text, dark = false) { return `<aside class="fact-card ${dark ? 'dark' : ''}"><span class="fact-icon">✧</span><div><span class="eyebrow">A LITTLE WILD KNOWLEDGE</span><p>${text}</p></div></aside>`; }
function impactPanel() {
  const level = levelInfo();
  return `<div class="impact-panel"><div class="level-icon">${icon('shield')}</div><div class="impact-details"><span class="eyebrow">YOUR ADVENTURE SO FAR</span><h3>Level ${level.number} · ${level.name}</h3><div class="progress-track" role="progressbar" aria-label="Progress to next level" aria-valuenow="${level.percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${level.percent}%"></span></div><span class="progress-caption">${level.number === 5 ? 'You reached Wildlife Hero. Keep making a difference.' : `${level.next - level.xp} XP to your next level`}</span></div><div class="impact-xp"><strong>${level.xp}<small> XP</small></strong><a href="#/profile">View my profile ${icon('arrow')}</a></div></div>`;
}

function homePage() {
  return `<section class="hero"><img class="hero-image" src="assets/hero.jpg" alt="A tiger looking ahead amid green forest surroundings" fetchpriority="high"><div class="hero-shade"></div><div class="container hero-content"><span class="hero-eyebrow"><span></span> A WILDER WORLD STARTS WITH YOU</span><h1>Protect Wildlife.<br>Protect <em>Our Future.</em></h1><p>Discover threatened animals, understand their stories,<br>and find out what you can do to help.</p><div class="hero-buttons"><a class="button button-lime" href="#/animals">Explore the animals ${icon('arrow')}</a><a class="button button-glass" href="#/actions">Start your mission ${icon('diagonal')}</a></div><div class="hero-bottom"><span>${icon('compass')} Stay curious. Go wild.</span><a href="#/animal/tiger" class="hero-animal"><span class="little-label">DISCOVER A TIGER’S STORY</span><span>Amur tiger <span class="tiny-dot"></span> <small>Endangered</small> ${icon('diagonal')}</span></a></div></div><span class="hero-side-note">NATURE DOESN’T HAVE A REPLACEMENT.</span></section>
  <section class="stats-strip container"><div class="stats-title">A planet worth<br><strong>protecting.</strong></div><div class="stat"><strong>45,000<span>+</span></strong><span>species threatened with extinction¹</span></div><div class="stat"><strong>6</strong><span>continents to explore</span></div><div class="stat"><strong>1</strong><span>generation to make a difference</span></div><div class="stat-spark" aria-hidden="true">✳</div></section>
  <section class="section container"><div class="section-heading"><div><span class="eyebrow">MEET YOUR WILD NEIGHBOURS</span><h2>Incredible animals.<br><em>Uncertain futures.</em></h2></div><div class="heading-aside"><p>Get to know the animals we share our planet with.<br>Their stories are worth hearing.</p><a class="text-link" href="#/animals">Discover all animals ${icon('arrow')}</a></div></div><div class="animal-grid">${[NATURA.animals[1], NATURA.animals[0], NATURA.animals[2]].map(animalCard).join('')}</div></section>
  <section class="threat-section"><div class="container section"><div class="section-heading"><div><span class="eyebrow">THE BIG PICTURE</span><h2>Why are animals<br><em>disappearing?</em></h2></div><p class="heading-aside">Understanding the problem is the first step.<br>Changing the story is the next.</p></div><div class="threat-grid">${NATURA.threats.map((t,i) => `<details class="threat-card reveal"><summary><span class="threat-top"><span class="threat-icon">${icon(t.icon)}</span><span class="card-number">0${i+1}</span></span><h3>${t.name}</h3><p>${t.text}</p><span class="text-link">What you can do <span class="plus">+</span></span></summary><div class="threat-action">${t.action}<a href="#/actions">Find a challenge ${icon('arrow')}</a></div></details>`).join('')}</div></div></section>
  <section class="section container"><div class="world-teaser"><div class="world-teaser-text"><span class="eyebrow">BIG WORLD. MANY STORIES.</span><h2>Let your curiosity<br><em>take you places.</em></h2><p>From misty mountain forests to the deep blue sea. Find out who lives where, and why their home matters.</p><a class="button" href="#/map">Explore the world map ${icon('diagonal')}</a><span class="teaser-note">${icon('pin')} Every place has a story to protect.</span></div><a href="#/map" class="mini-map" aria-label="Open the interactive world map">${worldMapSVG(false)}<span class="map-teaser-label">YOUR NEXT DISCOVERY IS OUT THERE ${icon('diagonal')}</span></a></div></section>
  <section class="section container action-preview"><div class="section-heading"><div><span class="eyebrow">SMALL STEPS. REAL CHANGE.</span><h2>You don’t need a cape.<br><em>Just a little care.</em></h2></div><a href="#/actions" class="text-link">Find your mission ${icon('arrow')}</a></div><div class="home-challenges">${NATURA.challenges.slice(0,3).map(c => challengeCard(c, true)).join('')}</div></section>
  <section class="container quiz-banner"><div class="quiz-decoration" aria-hidden="true">?</div><div><span class="eyebrow">CURIOUS MINDS, THIS ONE’S FOR YOU</span><h2>How wild is your knowledge?</h2><p>10 questions. A few surprises. A whole lot of wildlife.</p></div><a class="button button-lime" href="#/quiz">Take the quiz ${icon('arrow')}</a></section>
  <div class="container home-fact">${factCard('A tiger’s stripes are as unique as your fingerprints. Nature has its own signature.')}<p class="source-note">¹ More than 45,000 assessed species of animals, plants, and fungi are threatened. <a href="https://nrl.iucnredlist.org/resources/summary-statistics" target="_blank" rel="noopener noreferrer">Explore the IUCN Red List ↗</a></p></div>`;
}

function animalsPage() {
  return `${pageIntro('THE WILDLIFE FIELD GUIDE','Meet the wild.<br><em>Know what’s at stake.</em>','Big personalities. Remarkable adaptations. Discover the animals whose stories need a different ending.')}<section class="container animal-directory"><div class="filters"><label class="search-field">${icon('search')}<input type="search" id="animal-search" placeholder="Search an animal…" aria-label="Search an animal"></label><label class="select-field"><span>Continent</span><select id="continent-filter"><option value="">All continents</option>${continents.map(c=>`<option>${c}</option>`).join('')}</select></label><label class="select-field"><span>Animal type</span><select id="type-filter"><option value="">All types</option>${['Mammal','Reptile','Amphibian','Bird'].map(c=>`<option>${c}</option>`).join('')}</select></label><label class="select-field"><span>Conservation status</span><select id="status-filter"><option value="">All statuses</option>${['Vulnerable','Endangered','Critically endangered'].map(c=>`<option>${c}</option>`).join('')}</select></label><button class="reset-filters" id="reset-filters" aria-label="Reset all filters">${icon('refresh')}</button></div><div class="directory-meta"><span id="animal-count" aria-live="polite">${NATURA.animals.length} animals to discover</span><span class="status-legend"><span class="vulnerable">● Vulnerable</span><span class="endangered">● Endangered</span><span class="critical">● Critically endangered</span></span></div><div class="animal-grid" id="animal-results">${NATURA.animals.map(animalCard).join('')}</div><div class="directory-note">${icon('book')} Each profile focuses on a specific species or subspecies. Conservation status is about extinction risk in the wild, and can change as new evidence emerges. <a href="#/about">Read our sources ${icon('arrow')}</a></div></section>`;
}
function filterAnimals() {
  const query = $('#animal-search').value.toLowerCase().trim(), continent = $('#continent-filter').value, type = $('#type-filter').value, status = $('#status-filter').value;
  const results = NATURA.animals.filter(a => (!query || `${a.name} ${a.scientific} ${a.region}`.toLowerCase().includes(query)) && (!continent || a.continents.includes(continent)) && (!type || a.type === type) && (!status || a.status === status));
  $('#animal-count').textContent = `${results.length} animal${results.length === 1 ? '' : 's'} to discover`;
  $('#animal-results').innerHTML = results.length ? results.map(animalCard).join('') : `<div class="empty-state">${icon('search')}<h3>No animals found here.</h3><p>Try another name or clear your filters to keep exploring.</p><button class="button" data-reset-filters>Clear filters ${icon('refresh')}</button></div>`;
  observeReveals();
}
function animalPage(id) {
  const a = NATURA.animals.find(animal=>animal.id === id);
  if (!a) return notFound();
  if (!progress.discovered.includes(a.id)) { progress.discovered.push(a.id); saveProgress(); }
  return `<div class="container breadcrumb"><a href="#/animals">${icon('arrow','back-arrow')} All animals</a><span>${a.name}</span></div><section class="detail-hero container"><img src="${imageFor(a)}" alt="${a.name}" style="object-position:${a.position || 'center'}"><div class="detail-hero-content">${statusBadge(a)}<h1>${a.name}</h1><p><i>${a.scientific}</i> <span>·</span> ${a.region}</p></div></section><section class="container detail-info"><div>${icon('pin')}<span>Habitat</span><strong>${a.habitat}</strong></div><div>${icon('globe')}<span>Wild population</span><strong>${a.population}</strong></div><div>${icon('shield')}<span>Conservation status</span><strong>${a.status}</strong></div><div>${icon('leaf')}<span>On the menu</span><strong>${a.diet}</strong></div><div>${icon('clock')}<span>Lifespan</span><strong>${a.life}</strong></div></section><section class="section container detail-story"><div><span class="eyebrow">UNDERSTAND THEIR WORLD</span><h2>A remarkable life.<br><em>A vulnerable home.</em></h2><p class="body-large">${a.why}</p><a class="text-link" href="${a.source}" target="_blank" rel="noopener noreferrer">Read the conservation source ${icon('diagonal')}</a></div><div class="detail-threats">${a.threats.map(id => { const t = NATURA.threats.find(t=>t.id === id); return `<div class="detail-threat"><span class="threat-icon">${icon(t.icon)}</span><div><h3>${t.name}</h3><p>${t.subtitle}</p></div></div>`; }).join('')}</div></section><section class="container">${factCard(a.fact)}</section><section class="section container"><div class="section-heading"><div><span class="eyebrow">YOUR PART IN THEIR STORY</span><h2>Small actions.<br><em>A better tomorrow.</em></h2></div><p class="heading-aside">Try a challenge. Build a habit.<br>Earn 25 XP with every completed step.</p></div><div class="animal-challenges">${a.actions.map((text,i) => { const id=`animal-${a.id}-${i}`, done=progress.completed.includes(id); return `<label class="animal-challenge ${done?'completed':''}"><span class="challenge-step">0${i+1}</span><strong>${text}</strong><span class="challenge-reward">+25 XP</span><span class="check-line"><input type="checkbox" data-challenge="${id}" data-xp="25" ${done?'checked':''}> Challenge completed</span></label>`; }).join('')}</div></section><section class="section container"><div class="section-heading"><div><span class="eyebrow">KEEP YOUR CURIOSITY GOING</span><h2>More wild stories.</h2></div><a class="text-link" href="#/map">Find animals on the map ${icon('arrow')}</a></div><div class="animal-grid">${NATURA.animals.filter(b=>b.id!==a.id && b.continents.some(c=>a.continents.includes(c))).slice(0,3).map(animalCard).join('')}</div></section>`;
}

const continents = ['Africa','Europe','Asia','North America','South America','Oceania'];
const continentPaths = {
  'North America':'M68 92 90 66 143 45 179 49 210 36 245 52 271 70 302 73 318 91 297 111 276 115 265 139 242 147 231 172 216 186 211 213 230 229 244 227 260 246 280 251 278 266 262 267 247 254 231 249 222 236 197 226 183 204 168 188 154 169 134 155 126 130 105 121 90 124 74 115Z M298 40 347 27 384 39 385 61 360 85 333 105 312 96 303 70Z',
  'South America':'M278 264 300 269 321 283 348 295 363 316 354 338 342 353 337 377 323 396 314 421 302 444 290 453 282 434 277 407 268 383 265 358 254 337 250 309 262 281Z',
  'Europe':'M448 123 459 109 477 106 484 87 499 70 512 78 506 104 522 118 545 115 553 137 541 153 519 151 508 167 495 158 487 146 474 154 461 150 442 159 435 143Z M429 119 435 99 447 103 445 123 438 132Z M397 85 414 80 424 89 410 98Z',
  'Africa':'M450 166 476 157 507 169 527 165 543 184 549 205 569 218 574 237 594 236 584 263 570 277 557 286 554 313 544 338 525 357 510 358 495 337 486 317 485 290 471 269 457 259 439 240 431 216 433 190Z M578 319 584 298 591 299 591 323 583 344 576 338Z',
  'Asia':'M517 73 542 61 571 65 600 56 630 69 654 62 691 70 714 59 748 66 775 61 803 73 833 69 862 85 894 91 927 112 922 131 901 138 883 121 862 145 845 155 841 179 824 193 806 185 791 205 775 216 781 239 794 249 792 270 782 271 770 251 759 239 747 249 736 239 735 215 723 205 711 213 700 238 687 251 677 237 667 211 651 197 636 199 623 182 613 191 605 210 587 205 569 189 557 168 540 155 552 139 548 116 522 116 505 105Z M850 170 859 152 868 147 866 170 857 184 849 181Z M782 279 799 280 809 290 824 294 824 302 804 299 786 290Z M842 265 849 249 855 255 852 279 845 283Z M842 304 868 304 883 314 899 313 912 322 905 329 880 322 863 318 846 313Z',
  'Oceania':'M831 344 851 333 871 335 884 329 902 339 918 349 925 373 913 392 893 399 871 389 846 394 825 382 818 366Z M926 406 942 389 946 397 936 414 923 422 918 416Z M945 379 954 366 958 375 949 389Z'
};
function worldMapSVG(interactive = true) {
  return `<svg class="world-map-svg" viewBox="0 0 1000 500" ${interactive ? 'role="group" aria-label="Interactive world map. Choose a continent or animal marker."' : 'aria-hidden="true"'}><defs><pattern id="map-dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#284f3c" opacity=".12"/></pattern></defs><rect width="1000" height="500" fill="url(#map-dots)"/>${Object.entries(continentPaths).map(([name,path]) => `<path d="${path}" class="continent ${mapContinent===name?'selected':''}" ${interactive?`data-continent="${name}" tabindex="0" role="button" aria-label="Explore ${name}" aria-pressed="${mapContinent===name}"`:''}/>`).join('')}${NATURA.animals.filter(a=> !interactive || mapContinent==='All' || a.continents.includes(mapContinent)).map(a=>`<g transform="translate(${a.coordinates[0]*10},${a.coordinates[1]*5})" class="map-marker" ${interactive?`tabindex="0" role="button" data-marker="${a.id}" aria-label="Discover ${a.name}"`:''}><circle class="marker-halo" r="13"/><circle r="7"/><circle class="marker-core" r="2.5"/><title>${a.name}</title></g>`).join('')}<text x="177" y="155">NORTH AMERICA</text><text x="282" y="330">SOUTH AMERICA</text><text x="470" y="137">EUROPE</text><text x="496" y="247">AFRICA</text><text x="716" y="156">ASIA</text><text x="849" y="371">OCEANIA</text></svg>`;
}
function mapPage() {
  return `${pageIntro('YOUR WORLD, WAITING TO BE EXPLORED','A whole world.<br><em>A shared future.</em>','Follow your curiosity across continents. Choose a region or a marker to meet its wild neighbours.')}<section class="container map-section"><div class="continent-tabs" role="group" aria-label="Filter by continent">${['All',...continents].map(c=>`<button data-map-filter="${c}" class="${mapContinent===c?'active':''}" aria-pressed="${mapContinent===c}">${c==='All'?'The whole world':c}</button>`).join('')}</div><div class="map-canvas"><span class="map-caption">${icon('compass')} YOUR WILDLIFE ATLAS</span><div id="world-map">${worldMapSVG()}</div><div id="map-popup" class="map-popup" aria-live="polite"></div><div class="map-bottom"><span><span class="map-key-dot"></span> An animal story to discover</span><span>Illustrative locations · not full species ranges</span></div></div><div class="section-heading map-results-heading"><h2 id="map-result-title">${mapContinent==='All'?'Wildlife around the world':`Discover ${mapContinent}`}</h2><span id="map-result-count"></span></div><div id="map-results" class="animal-grid"></div></section>`;
}
function updateMap(continent) {
  mapContinent = continent;
  document.querySelectorAll('[data-map-filter]').forEach(b=>{ b.classList.toggle('active',b.dataset.mapFilter===continent); b.setAttribute('aria-pressed',b.dataset.mapFilter===continent); });
  $('#world-map').innerHTML = worldMapSVG();
  $('#map-popup').innerHTML = ''; $('#map-popup').classList.remove('open');
  const animals = NATURA.animals.filter(a=>continent==='All'||a.continents.includes(continent));
  $('#map-results').innerHTML = animals.map(animalCard).join('');
  $('#map-result-title').textContent = continent==='All'?'Wildlife around the world':`Discover ${continent}`;
  $('#map-result-count').textContent = `${animals.length} stories to explore`;
  observeReveals();
}
function showMapPopup(id) {
  const a = NATURA.animals.find(a=>a.id===id); if (!a) return;
  const popup=$('#map-popup'); popup.innerHTML=`<button class="popup-close" aria-label="Close animal preview">×</button><img src="${imageFor(a)}" alt="${a.name}"><div>${statusBadge(a)}<h3>${a.name}</h3><p>${a.region}</p><a class="text-link" href="#/animal/${a.id}">Discover more ${icon('arrow')}</a></div>`; popup.classList.add('open');
}

function challengeCard(c, preview = false) {
  const done = progress.completed.includes(c.id);
  return `<article class="challenge-card reveal ${done?'completed':''}"><div class="challenge-top"><span class="challenge-icon">${icon(c.icon)}</span><span class="challenge-reward">+${c.xp} XP ${icon('bolt')}</span></div><span class="eyebrow">${c.category}</span><h3>${c.title}</h3><p>${c.text}</p><div class="challenge-bottom"><span>${icon('clock')} ${c.time}</span>${preview?`<a class="text-link" href="#/actions">Accept mission ${icon('arrow')}</a>`:`<label class="complete-toggle"><input type="checkbox" data-challenge="${c.id}" data-xp="${c.xp}" ${done?'checked':''}><span>${done?'Completed':'Mark complete'}</span></label>`}</div></article>`;
}
function actionsPage() {
  return `${pageIntro('THIS IS WHERE CHANGE BEGINS','Small choices.<br><em>Real impact.</em>','You don’t have to be a scientist to help wildlife. Small choices, made together, can make a world of difference.')}<section class="container"><div id="impact-panel">${impactPanel()}</div><div class="section-heading challenges-heading"><div><span class="eyebrow">CHOOSE YOUR NEXT CHALLENGE</span><h2>Your mission starts here.</h2></div><span class="soft-label">${icon('leaf')} Good for you. Better for the planet.</span></div><div class="challenge-grid">${NATURA.challenges.map(c=>challengeCard(c)).join('')}</div><p class="source-note challenge-note">XP celebrates your learning and habits. Check a challenge after you’ve done it; each challenge earns its reward once. Unchecking removes its XP.</p></section><section class="section container"><div class="level-journey"><span class="eyebrow">EVERY EXPLORER STARTS SOMEWHERE</span><h2>Grow into a wildlife hero.</h2><div class="levels">${['Explorer','Wildlife Friend','Protector','Guardian','Wildlife Hero'].map((name,i)=>`<div class="level ${levelInfo().number>=i+1?'unlocked':''}"><span>${icon(i===4?'star':'shield')}</span><small>LEVEL ${i+1} · ${i*200} XP</small><strong>${name}</strong></div>`).join('')}</div></div></section>`;
}
function completeChallenge(input) {
  const { challenge:id, xp } = input.dataset;
  const known = NATURA.challenges.some(c=>c.id===id) || NATURA.animals.some(a=>[0,1,2].some(n=>id===`animal-${a.id}-${n}`));
  if (!known) return;
  const previousLevel=levelInfo().number;
  if (input.checked && !progress.completed.includes(id)) { progress.completed.push(id); toast(`Nice work! +${xp} XP. One small step for a wilder world.`); }
  else if (!input.checked) { progress.completed=progress.completed.filter(c=>c!==id); toast('Challenge unchecked. You can complete it again when you’re ready.'); }
  saveProgress();
  const card=input.closest('.challenge-card, .animal-challenge'); card.classList.toggle('completed',input.checked);
  const label=input.closest('.complete-toggle'); if(label) $('span',label).textContent=input.checked?'Completed':'Mark complete';
  if ($('#impact-panel')) $('#impact-panel').innerHTML=impactPanel();
  document.querySelectorAll('.level').forEach((el,i)=>el.classList.toggle('unlocked',levelInfo().number>=i+1));
  if(levelInfo().number>previousLevel) toast(`Level up! You’re now a Level ${levelInfo().number} ${levelInfo().name}.`);
}

function quizPage() {
  return `${pageIntro('LET YOUR CURIOSITY SHINE','How wild is<br><em>your knowledge?</em>','Ten questions. Instant discoveries. Let’s see what you know about the wild world.')}<section class="container quiz-section"><div class="quiz-shell" id="quiz-content"></div><p class="quiz-footnote">${icon('book')} No timer. No pressure. Every answer is a chance to learn something.</p></section>`;
}
function renderQuiz() {
  const root=$('#quiz-content');
  if (quiz.finished) {
    const score=quiz.answers.filter((answer,i)=>answer===NATURA.quiz[i].answer).length;
    if(!progress.quizPlayed || score>progress.bestQuiz) progress.bestQuiz=score;
    progress.quizPlayed=true; saveProgress();
    const missed=[...new Set(NATURA.quiz.filter((q,i)=>quiz.answers[i]!==q.answer).map(q=>q.animal))];
    root.innerHTML=`<div class="quiz-result"><span class="result-medal">${icon(score===10?'star':'shield')}</span><span class="eyebrow">YOUR EXPEDITION IS COMPLETE</span><h2>${score>=8?'Wildlife expert':score>=5?'Nature navigator':'Curious explorer'}</h2><p>You scored <strong>${score} out of 10.</strong> ${score>=8?'Your knowledge is a powerful tool. Put it into action.':'Every discovery brings you closer. Keep your curiosity going.'}</p><div class="score-ring" style="--score:${score*10}%"><strong>${score}<small>/10</small></strong></div><div class="result-buttons"><button class="button" id="restart-quiz">Try again ${icon('refresh')}</button><a class="button button-outline" href="#/animals">Keep discovering ${icon('arrow')}</a></div>${missed.length?`<div class="quiz-recommendations"><span class="eyebrow">A FEW STORIES TO EXPLORE NEXT</span><div>${missed.map(id=>{const a=NATURA.animals.find(a=>a.id===id);return `<a href="#/animal/${id}">${a.name} ${icon('arrow')}</a>`;}).join('')}</div></div>`:`<a class="text-link" href="#/profile">See your Quiz Master badge ${icon('arrow')}</a>`}</div>`;
    return;
  }
  const q=NATURA.quiz[quiz.index], answered=quiz.answers[quiz.index] !== undefined, selected=quiz.answers[quiz.index];
  root.innerHTML=`<div class="quiz-progress-row"><span>QUESTION ${String(quiz.index+1).padStart(2,'0')} <span>/ 10</span></span><span>${icon('leaf')} Knowledge is your superpower</span></div><div class="quiz-progress"><span style="width:${quiz.index*10}%"></span></div><h2>${q.question}</h2><div class="quiz-options">${q.options.map((option,i)=>`<button data-answer="${i}" class="quiz-option ${answered?(i===q.answer?'correct':i===selected?'incorrect':'muted'):''}" ${answered?'disabled':''}><span class="option-letter">${'ABCD'[i]}</span>${option}${answered && i===q.answer?icon('check'):answered && i===selected?'<span aria-hidden="true">×</span>':''}</button>`).join('')}</div>${answered?`<div class="quiz-feedback ${selected===q.answer?'is-correct':'is-incorrect'}" role="status"><strong>${selected===q.answer?'That’s right!':'Good discovery. Here’s the answer.'}</strong><p>${q.explanation}</p></div><div class="quiz-next"><button id="next-question" class="button">${quiz.index===9?'See my results':'Next question'} ${icon('arrow')}</button></div>`:`<p class="quiz-prompt">Choose the answer that feels right.</p>`}`;
}

function profilePage() {
  const visitedContinents=new Set(progress.discovered.flatMap(id=>NATURA.animals.find(a=>a.id===id).continents));
  const badges=[{icon:'compass',name:'First Explorer',text:'Discover your first animal.',done:progress.discovered.length>0},{icon:'globe',name:'World Traveler',text:'Discover wildlife from five continents.',done:visitedContinents.size>=5},{icon:'star',name:'Quiz Master',text:'Score a perfect 10 in the quiz.',done:progress.bestQuiz===10},{icon:'leaf',name:'Eco Hero',text:'Complete five challenges.',done:progress.completed.length>=5}];
  return `${pageIntro('YOUR STORY IS JUST BEGINNING','My Natura.<br><em>Leave a lighter footprint.</em>','Every discovery, every small action, every new idea. This is your adventure so far.')}<section class="container profile-section">${impactPanel()}<div class="profile-stats"><div>${icon('check')}<strong>${progress.completed.length}</strong><span>Challenges completed</span></div><div>${icon('compass')}<strong>${progress.discovered.length}<small> / ${NATURA.animals.length}</small></strong><span>Animals discovered</span></div><div>${icon('star')}<strong>${progress.quizPlayed?progress.bestQuiz:'—'}<small> / 10</small></strong><span>Best quiz score</span></div></div><div class="section-heading"><h2>A collection of little milestones.</h2><span class="soft-label">Keep exploring to unlock your badges</span></div><div class="badges-grid">${badges.map(b=>`<div class="badge-card ${b.done?'earned':''}"><span class="badge-icon">${icon(b.icon)}</span><span class="eyebrow">${b.done?'UNLOCKED':'YET TO DISCOVER'}</span><h3>${b.name}</h3><p>${b.text}</p></div>`).join('')}</div><div class="profile-next"><h3>Where will your curiosity take you next?</h3><a href="#/animals" class="button">Discover an animal ${icon('arrow')}</a><a href="#/actions" class="button button-outline">Choose a challenge ${icon('arrow')}</a></div><p class="source-note">Your progress is saved on this browser and device. No account or personal information needed. <button class="inline-button" id="reset-progress">Reset my progress</button></p><div id="reset-confirmation"></div></section>`;
}
function aboutPage() {
  return `${pageIntro('A LITTLE CURIOSITY CAN CHANGE EVERYTHING','For a generation<br><em>that gives a wild.</em>','Natura exists to show just how extraordinary nature is, why wildlife needs our help, and how all of us can be part of a better future.')}<section class="container about-image"><img src="assets/forest.jpg" alt="Sunlight filtering through a green forest" loading="lazy"><span>THE FUTURE IS IN OUR NATURE.</span></section><section class="section container"><div class="values-grid">${[{icon:'compass',title:'Discover',text:'Meet remarkable animals and explore the places they call home.'},{icon:'book',title:'Understand',text:'Connect the dots between our everyday choices and the future of wildlife.'},{icon:'leaf',title:'Act',text:'Start small. Build habits. Discover the difference you can make.'}].map((v,i)=>`<div><span class="eyebrow">0${i+1} / ${v.title.toUpperCase()}</span>${icon(v.icon)}<h2>${v.title}.</h2><p>${v.text}</p></div>`).join('')}</div></section><section class="container about-story"><span class="eyebrow">LEARNING WITH PURPOSE</span><h2>A field guide.<br><em>A first step.</em></h2><p>Natura is an independent educational project for young explorers. It brings wildlife stories, geography, and everyday action together in one place. We aren’t a conservation charity; we’re a starting point for curiosity and informed choices.</p><p>Our animal profiles name specific species or subspecies because “elephant”, “turtle”, or “rhino” can describe animals with different conservation statuses. Population figures change and can be uncertain, so we describe trends instead of presenting estimates as exact counts. Lifespans are approximate.</p><div class="source-links"><h3>Go deeper. Follow the evidence.</h3><a href="https://nrl.iucnredlist.org/" target="_blank" rel="noopener noreferrer">IUCN Red List — conservation assessments ${icon('diagonal')}</a><a href="https://www.worldwildlife.org/species" target="_blank" rel="noopener noreferrer">WWF — wildlife and habitat conservation ${icon('diagonal')}</a><p>Each animal profile also links to its conservation source. Wildlife photography is sourced from Unsplash and Wikimedia Commons; credits are listed in the project’s asset file. The atlas shows illustrative discovery points rather than exact ranges.</p></div>${photoCredits()}</section><section class="container quiz-banner"><div><span class="eyebrow">YOUR NEXT CHAPTER</span><h2>The wild is waiting.</h2><p>One new discovery. One small action. Start there.</p></div><a class="button button-lime" href="#/actions">Start your mission ${icon('arrow')}</a></section>`;
}
function notFound() { return `${pageIntro('A SMALL DETOUR','This trail ends here.','Let’s head back to somewhere wild.')}<div class="container empty-state"><a href="#/animals" class="button">Explore the animals ${icon('arrow')}</a></div>`; }

let revealObserver;
function observeReveals() {
  if(revealObserver) revealObserver.disconnect();
  if(!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { document.querySelectorAll('.reveal').forEach(el=>el.classList.add('revealed')); return; }
  revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('revealed');revealObserver.unobserve(entry.target);}}),{threshold:0.06});
  document.querySelectorAll('.reveal').forEach(el=>revealObserver.observe(el));
}
function route() {
  const routePath=location.hash.slice(1) || '/', [page,id]=routePath.split('/').filter(Boolean);
  const pages={animals:animalsPage,map:mapPage,actions:actionsPage,quiz:quizPage,profile:profilePage,about:aboutPage};
  main.innerHTML=page==='animal'?animalPage(id):!page?homePage():pages[page]?pages[page]():notFound();
  const title=page==='animal'?NATURA.animals.find(a=>a.id===id)?.name:({animals:'The wildlife field guide',map:'Explore the world',actions:'Make an impact',quiz:'The wildlife quiz',profile:'My Natura',about:'Our story'})[page];
  document.title=title?`${title} — Natura`:'Natura — Protect Wildlife. Protect Our Future.';
  document.querySelectorAll('[data-page]').forEach(a=>{const active=a.dataset.page===(page==='animal'?'animals':page||'home');a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('.main-nav').classList.remove('open'); $('.menu-toggle').setAttribute('aria-expanded','false'); $('.menu-toggle').setAttribute('aria-label','Open navigation');
  if(page==='map') updateMap(mapContinent);
  if(page==='quiz') renderQuiz();
  window.scrollTo({top:0,behavior:'instant'});
  observeReveals();
}
document.addEventListener('click', event=>{
  const target=event.target;
  if(target.closest('.menu-toggle')) { const open=$('.main-nav').classList.toggle('open'); $('.menu-toggle').setAttribute('aria-expanded',open); $('.menu-toggle').setAttribute('aria-label',open?'Close navigation':'Open navigation'); }
  if(target.closest('#reset-filters, [data-reset-filters]')) { ['animal-search','continent-filter','type-filter','status-filter'].forEach(id=>$('#'+id).value=''); filterAnimals(); }
  const continent=target.closest('[data-map-filter], [data-continent]'); if(continent) updateMap(continent.dataset.mapFilter || continent.dataset.continent);
  const marker=target.closest('[data-marker]'); if(marker) showMapPopup(marker.dataset.marker);
  if(target.closest('.popup-close')) { $('#map-popup').classList.remove('open'); const selectedMarker=$('[data-marker]'); if(selectedMarker) selectedMarker.focus(); }
  const answer=target.closest('[data-answer]'); if(answer && quiz.answers[quiz.index]===undefined) { quiz.answers[quiz.index]=Number(answer.dataset.answer); renderQuiz(); }
  if(target.closest('#next-question')) { if(quiz.index===9)quiz.finished=true;else quiz.index++;renderQuiz();$('#quiz-content').scrollIntoView({behavior:'smooth',block:'start'}); }
  if(target.closest('#restart-quiz')) {quiz={index:0,answers:[],finished:false};renderQuiz();}
  if(target.closest('#reset-progress')) $('#reset-confirmation').innerHTML='<div class="reset-confirm"><p>Reset all XP, discoveries, and quiz results on this device?</p><button class="button button-small" id="confirm-reset">Reset progress</button><button class="button button-outline button-small" id="cancel-reset">Keep exploring</button></div>';
  if(target.closest('#cancel-reset')) $('#reset-confirmation').innerHTML='';
  if(target.closest('#confirm-reset')) {progress=defaultProgress();quiz={index:0,answers:[],finished:false};saveProgress();route();toast('A fresh adventure awaits. Your progress has been reset.');}
});
document.addEventListener('input',event=>{if(event.target.id==='animal-search')filterAnimals();});
document.addEventListener('change',event=>{if(event.target.matches('#continent-filter, #type-filter, #status-filter'))filterAnimals();if(event.target.matches('[data-challenge]'))completeChallenge(event.target);});
document.addEventListener('keydown',event=>{
  if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-continent], [data-marker]')) {event.preventDefault();event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}
  if(event.key==='Escape') { $('.main-nav').classList.remove('open');$('.menu-toggle').setAttribute('aria-expanded','false');$('.menu-toggle').setAttribute('aria-label','Open navigation');if($('#map-popup'))$('#map-popup').classList.remove('open'); }
});
window.addEventListener('hashchange',()=>{route(); main.focus({preventScroll:true});});
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){try{const saved=JSON.parse(event.newValue);if(saved && Array.isArray(saved.completed)&&Array.isArray(saved.discovered))progress=saved;else progress=defaultProgress();$('#header-xp').textContent=`${xpTotal()} XP`;route();}catch{}}});
$('#year').textContent=new Date().getFullYear();
$('#header-xp').textContent=`${xpTotal()} XP`;
route();
