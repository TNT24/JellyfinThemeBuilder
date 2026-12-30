// ---- Diagnostics ----

async function runDiagnostics() {
    const box = document.getElementById('tb_diag');
    const list = document.getElementById('tb_diag_list');
    box.style.display = 'flex';
    list.innerHTML = 'Checking…';
    const rows = [];
    const add = (ok, title, detail) => rows.push({ ok, title, detail });
    const text = (url) => fetch(url, { cache: 'no-store' }).then(r => r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status)));

    add(true, 'Editor script running', 'Version ' + TB_VERSION);
    try {
        const html = await text(ApiClient.getUrl('web/index.html'));
        add(html.indexOf('ThemeBuilder/editor.js') !== -1, 'Server adds the theme to the web client',
            html.indexOf('ThemeBuilder/editor.js') !== -1 ? 'index.html includes the editor script and stylesheet.' : 'index.html does not include the script. Is File Transformation installed and enabled?');
    } catch (e) { add(false, 'Server adds the theme to the web client', 'Could not load index.html: ' + e.message); }
    let st = null;
    // What the server recorded while registering with File Transformation, and its periodic check of the page.
    try {
        st = await ApiClient.getJSON(ApiClient.getUrl('ThemeBuilder/status'));
        const inj = st.injection;
        const when = (iso) => iso ? new Date(iso).toLocaleString() : 'not yet';
        add(inj.state === 'registered', 'Registered with File Transformation',
            inj.state === 'registered'
                ? `At ${when(inj.registeredAt)}${(inj.registeredAttempt || inj.attempts) > 1 ? ` (attempt ${inj.registeredAttempt || inj.attempts})` : ''}, ${inj.copiesRegistered} of ${inj.copies} loaded copies. Page last checked ${when(inj.lastCheckAt)}${inj.lastCheckInjected === false ? ' and the script was missing' : ''}${inj.repairs ? `; repaired ${inj.repairs} time(s)` : ''}.`
                : `State: ${escapeHtml(inj.state)} after ${inj.attempts} attempt(s)${inj.error ? ': ' + escapeHtml(inj.error) : ''}. Restart Jellyfin; Dashboard > Activity has the details.`);
    } catch (e) { add(false, 'Registered with File Transformation', 'Could not read the server\'s status: ' + e.message); }

    const sheet = [...document.styleSheets].find(s => (s.href || '').indexOf('ThemeBuilder/style.css') !== -1);
    let ruleCount = -1;
    try { ruleCount = sheet ? sheet.cssRules.length : -1; } catch (e) { ruleCount = -1; }
    add(ruleCount > 0, 'Saved theme stylesheet loaded', ruleCount > 0 ? ruleCount + ' rules active.' : 'style.css is missing or empty. Save the theme once.');

    add(!!st && st.cssVersion === TB_VERSION, 'Theme built by this version', st ? 'Built by ' + (st.cssVersion || 'nothing yet') + '. The server rebuilds it when it starts.' : 'The server didn\'t report it.');
    add(!!st && st.brandingInSync, 'TV apps get the same theme (Custom CSS copy)', st && st.brandingInSync ? 'The copy in Dashboard > General > Custom CSS matches.' : 'The Custom CSS copy is missing or out of date. Save the theme to update it.');

    // A page chunk corrupted by an over-broad File Transformation pattern starts with "<" instead of JavaScript.
    // Script names differ between jellyfin-web versions, so check the web client's own scripts, the ones whose names
    // an over-broad pattern would hit ("index", "html", "details") first.
    const risky = (n) => /index|html|details/i.test(n.split('/').pop()) ? 0 : 1;
    const chunks = [...new Set(performance.getEntriesByType('resource').map(r => r.name.split('?')[0])
        .filter(n => n.indexOf(location.origin) === 0 && /\/web\/[^?]*\.js$/.test(n) && n.indexOf('ThemeBuilder') === -1))]
        .sort((a, b) => risky(a) - risky(b));
    if (chunks.length) {
        let bad = [];
        for (const c of chunks.slice(0, 6)) {
            try { if ((await text(c)).trimStart().startsWith('<')) bad.push(c.split('/').pop()); } catch (e) { /* ignore */ }
        }
        add(bad.length === 0, 'Page scripts are not corrupted', bad.length ? 'Corrupted: ' + bad.join(', ') : 'Checked ' + Math.min(chunks.length, 6) + ' page scripts.');
    } else {
        add(true, 'Page scripts are not corrupted', 'No page scripts loaded yet (open a details page and run again to check).');
    }

    add(CSS.supports('selector(:has(a))'), 'Browser supports :has()', CSS.supports('selector(:has(a))') ? 'All options work in this browser.' : 'A few options (Play All/Shuffle, watched dimming, My Media row) won\'t apply in this browser.');

    list.innerHTML = rows.map(r => `<div class="tb-diag-row"><span style="color: ${r.ok ? '#6fcf6f' : '#ff8a80'}; font-weight: bold; width: 1.2em;">${r.ok ? '&#10003;' : '&#10007;'}</span><span><b style="color: #eee;">${r.title}</b><br><span style="font-size: 0.9em; color: #999;">${r.detail}</span></span></div>`).join('');
}
