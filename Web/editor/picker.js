// ---- Click the page to find its options ----
// Which options style an element: for each option, build the theme with that option changed and see which rules
// appear; the options whose new rules match the element (or a few of its ancestors) style it.
let pickIndex = null, pickIndexKey = '';

function altValue(f, cur) {
    if (f.type === 'checkbox') return !(cur === true || cur === 'true');
    if (f.type === 'range') return String(cur) === String(f.max) ? f.min : f.max;
    if (f.type === 'select') return (f.options.find(o => o[0] !== cur) || f.options[0])[0];
    if (f.type === 'color') return String(cur).toLowerCase() === '#123457' ? '#765432' : '#123457';
    return /Url$/.test(f.id) ? 'https://example.invalid/tb-pick.png' : 'Tb Pick';
}

function ruleTexts(css) {
    const set = new Set();
    const sheet = new CSSStyleSheet();
    try { sheet.replaceSync(css.replace(/@import[^;]*;/g, '')); } catch (e) { return set; }
    const walk = (list) => { for (const r of list) { if (r.selectorText) set.add(r.cssText); else if (r.cssRules) walk(r.cssRules); } };
    walk(sheet.cssRules);
    return set;
}

function buildPickIndex(v) {
    const key = JSON.stringify(v);
    if (pickIndex && key === pickIndexKey) return pickIndex;
    // Everything switched on, as a second baseline: options that only matter with another one on (glow size,
    // gradient colours…) show up there.
    const allOn = Object.assign({}, v);
    fields.forEach(f => { if (f.type === 'checkbox' && /^(Enable|Accent|Separate|Glass|Night|App|Filled)/.test(f.id)) allOn[f.id] = true; });
    allOn.BgGradient = v.BgGradient === 'off' ? 'linear' : v.BgGradient;
    if (!(Number(allOn.CardBorderWidth) > 0)) allOn.CardBorderWidth = '2';
    const bases = [[v, ruleTexts(buildCss(v))], [allOn, ruleTexts(buildCss(allOn))]];
    const index = {};
    fields.forEach(f => {
        if (f.section) return;
        const sels = new Set();
        for (const [base, rules] of bases) {
            const variant = Object.assign({}, base, { [f.id]: altValue(f, base[f.id]) });
            const changed = ruleTexts(buildCss(variant));
            // Both ways: rules the change adds, and rules it takes away (an option that's on by default).
            const add = (t) => splitSelectors(t.slice(0, t.indexOf('{'))).forEach(s => sels.add(s));
            changed.forEach(t => { if (!rules.has(t)) add(t); });
            rules.forEach(t => { if (!changed.has(t)) add(t); });
            if (sels.size) break;
        }
        // The selector as it applies to an element at rest: state pseudo-classes and pseudo-elements removed.
        index[f.id] = [...sels].map(s => s.replace(/::?(before|after|selection|placeholder|cue|-webkit-[\w-]+|-moz-[\w-]+)\b/g, '')
            .replace(/:(hover|focus-visible|focus-within|focus|active)\b/g, '').trim())
            .filter(s => s && !/^(html|:root|body|\*)$/.test(s));
    });
    pickIndex = index; pickIndexKey = key;
    return index;
}

// Rough CSS specificity: ids, then classes / attributes / pseudo-classes, then element names.
function specificity(sel) {
    const s = sel.replace(/:not\(|:is\(|:has\(|\)/g, ' ');
    const ids = (s.match(/#[\w-]+/g) || []).length;
    const classes = (s.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) || []).length;
    const types = (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|:[\w-]+/g, ' ').match(/[a-z][\w-]*/gi) || []).length;
    return ids * 100 + classes * 10 + types;
}

// Options that style `target`, most specific first: [{ f, depth, general }]. Options that restyle the whole app
// (the font, OLED black, the page colour…) match almost anything, so they go last, marked general.
function optionsFor(target, v) {
    const index = buildPickIndex(v);
    const chain = [];
    for (let n = target, d = 0; n && !/^(BODY|HTML)$/.test(n.tagName) && d < 8; n = n.parentElement, d++) chain.push(n);
    const found = [];
    fields.forEach(f => {
        if (f.section || !index[f.id]) return;
        let best = null;
        for (let d = 0; d < chain.length && !best; d++) {
            for (const s of index[f.id]) {
                let hit = false;
                try { hit = chain[d].matches(s); } catch (e) { /* selector this browser can't test */ }
                if (hit && (!best || specificity(s) > best.spec)) best = { depth: d, spec: specificity(s) };
            }
        }
        if (!best) return;
        // General: the option has a great many rules, or matched only through a bare element name (h1, button).
        const general = index[f.id].length > 25 || best.spec < 10;
        found.push({ f, depth: best.depth, spec: best.spec, general });
    });
    return found.sort((a, b) => (a.general - b.general) || a.depth - b.depth || b.spec - a.spec || fields.indexOf(a.f) - fields.indexOf(b.f));
}

// Scrolls the options list to an option and flashes it (clearing the search and "Changed only" filters).
function revealField(id) {
    const search = document.getElementById('tb_search'), changedOnly = document.getElementById('tb_changed_only');
    if (search.value) search.value = '';
    if (changedOnly.checked) changedOnly.checked = false;
    const f = optionById[id];
    if (!f) return;
    // Its own group tab; the full list if Essentials hides it, or if it's folded under its parent (it then shows
    // through a search for it instead, greyed with its hint).
    activeGroup = sections[f._sec].group;
    applyFilter();
    let row = document.querySelector(`#tb-live-panel .tb-field[data-id="${id}"]`);
    if (!row) return;
    if (row.style.display === 'none') { essentialsOnly = false; applyFilter(); }
    if (row.style.display === 'none') { search.value = f.label; applyFilter(); }
    prefs.set('group', activeGroup);
    prefs.set('essentials', essentialsOnly ? '1' : '0');
    const sec = row.closest('.tb-section');
    if (sec && sec.classList.contains('tb-collapsed')) sec.querySelector('.tb-sec-toggle').click();
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.classList.remove('tb-flash'); void row.offsetWidth; row.classList.add('tb-flash');
    const input = el(id);
    if (input) setTimeout(() => input.focus({ preventScroll: true }), 350);
}

function startPicking() {
    // In a phone or TV preview the click goes to the web client in the frame.
    const doc = previewDocument();
    const panel = document.getElementById('tb-live-panel');
    const outline = doc.createElement('div');
    outline.style.cssText = `position: fixed; pointer-events: none; z-index: 99998; border: 2px solid ${readValues().AccentColor}; border-radius: 3px; box-shadow: 0 0 0 9999px rgba(0,0,0,0.25); transition: all 0.06s; display: none;`;
    const banner = doc.createElement('div');
    banner.style.cssText = 'position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 100000; background: #1b1b1b; color: #eee; padding: 10px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 6px 24px rgba(0,0,0,0.6); font-family: sans-serif; font-size: 14px; pointer-events: none;';
    banner.textContent = 'Click anything to find the options that style it. Esc cancels.';
    const cursor = doc.createElement('style');
    cursor.id = 'tb-pick-cursor';
    cursor.textContent = '* { cursor: crosshair !important; }';
    doc.body.append(outline, banner, cursor);
    // On this page the panel lets the pointer through, so anything behind it can be picked too.
    if (doc === document) panel.classList.add('tb-seethrough');
    const at = (e) => doc.elementFromPoint(e.clientX, e.clientY);
    const move = (e) => {
        const t = at(e);
        if (!t || t === doc.body || t === doc.documentElement) { outline.style.display = 'none'; return; }
        const r = t.getBoundingClientRect();
        Object.assign(outline.style, { display: 'block', left: r.left - 2 + 'px', top: r.top - 2 + 'px', width: r.width + 4 + 'px', height: r.height + 4 + 'px' });
    };
    const docs = [...new Set([doc, document])];
    const stop = () => {
        doc.removeEventListener('mousemove', move, true);
        doc.removeEventListener('click', click, true);
        docs.forEach(d => d.removeEventListener('keydown', key, true));
        [outline, banner, cursor].forEach(e => e.remove());
        panel.classList.remove('tb-seethrough');
        stopPicking = null;
    };
    const click = (e) => {
        // The page mustn't act on this click (follow a link, play something).
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        const t = at(e);
        stop();
        if (t) showPickResults(t);
    };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } };
    if (stopPicking) stopPicking();
    stopPicking = stop;
    doc.addEventListener('mousemove', move, true);
    doc.addEventListener('click', click, true);
    docs.forEach(d => d.addEventListener('keydown', key, true));
}
let stopPicking = null;

function showPickResults(target) {
    const box = document.getElementById('tb_pick'), list = document.getElementById('tb_pick_list');
    const what = target.getAttribute('aria-label') || target.getAttribute('title') || (target.textContent || '').trim().slice(0, 40)
        || target.tagName.toLowerCase();
    document.getElementById('tb_pick_what').textContent = 'You clicked: ' + what;
    box.style.display = 'flex';
    list.textContent = 'Looking…';
    // Let "Looking…" paint: building the index takes a moment the first time.
    setTimeout(() => {
        const all = optionsFor(target, readValues());
        const specific = all.filter(x => !x.general).slice(0, 12), general = all.filter(x => x.general);
        const item = ({ f }) => `<button type="button" class="tb-pick-item" data-id="${f.id}">${f.label}<small>${sections[f._sec].section}</small></button>`;
        list.innerHTML = all.length
            ? specific.map(item).join('')
                + (general.length ? `<div style="color: #888; font-size: 0.85em; margin: 12px 0 6px;">${specific.length ? 'Also affects it, along with the whole app:' : 'Only options that change the whole app affect this:'}</div>` + general.map(item).join('') : '')
            : '<div style="color: #999;">No theme options style this. Try clicking the element around it, or a similar one elsewhere.</div>';
        list.querySelectorAll('.tb-pick-item').forEach(b => b.addEventListener('click', () => { box.style.display = 'none'; revealField(b.getAttribute('data-id')); }));
        const first = list.querySelector('.tb-pick-item');
        if (first) first.focus();
    }, 30);
}
