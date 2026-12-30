// ---- TV remote-focus preview ----
// The TV apps' web client (10.10) styles remote focus itself; the theme's rules land on top of those. The preview
// strip shows real web client buttons styled by both, with :focus turned into a class so several can look focused
// at once. Only the TV client's own defaults below are hand-copied (from its theme.css, emby-button and emby-tabs).
const TV_CLIENT_CSS = `
.emby-button { color: inherit; border-radius: 0.2em; padding: 0.9em 1em; font-weight: 600; }
.button-flat { background: transparent; }
.emby-tab-button { background: transparent; color: #999; padding: 1em 1.2em; border-radius: 0; font-weight: 600; }
.emby-tab-button-active { color: #fff; }
.paper-icon-button-light { background: transparent; color: inherit; border-radius: 50%; padding: 0.556em; display: inline-flex; }
.raised { background: #303030; color: rgba(255,255,255,0.87); }
.button-submit { background: #00a4dc; color: #fff; }
.raised:focus { background: #383838; }
.button-submit:focus { background: #0cb0e8; color: #fff; }
.emby-button.show-focus:focus { background: #00a4dc; color: #fff; }
.emby-tab-button.show-focus:focus { color: #00a4dc; background: 0 !important; }
.paper-icon-button-light.show-focus:focus { color: #00a4dc; }
.detailButton { display: inline-flex; flex-direction: column; justify-content: center; align-items: center; margin: 0 !important; padding: 0.7em 0.85em !important; }
`;

// Splits a selector list at top-level commas (not the ones inside :is(…) / :not(…)).
function splitSelectors(text) {
    const out = [];
    let depth = 0, start = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '(') depth++;
        else if (c === ')') depth--;
        else if (c === ',' && depth === 0) { out.push(text.slice(start, i).trim()); start = i + 1; }
    }
    out.push(text.slice(start).trim());
    return out.filter(Boolean);
}

// The rules of `css` that style the preview strip's buttons, re-aimed at it: :focus becomes .tb-pf, the TV
// header, tab strip and details page classes get stand-ins (the real ones carry page layout), and everything is scoped to
// the strip. Rules for desktop only (hover, keyboard, not-TV) are left out, as TVs never use them.
function tvFocusCss(css) {
    const sheet = new CSSStyleSheet();
    try { sheet.replaceSync(css.replace(/@import[^;]*;/g, '')); } catch (e) { return ''; }
    const wanted = /emby-tab-button|headerUserButton|detailButton|btnPlay|btnReplay|button-submit|paper-icon-button-light|emby-button|\.raised|button-flat/;
    const desktopOnly = /:not\(\.layout-tv\)|:hover|:focus-visible|:focus-within|:active|::-webkit|::-moz|Mui/;
    let out = '';
    for (const r of sheet.cssRules) {
        if (!r.selectorText) continue;      // @media (hover: hover) and the like: not on TV
        const sels = splitSelectors(r.selectorText)
            .filter(s => wanted.test(s) && !desktopOnly.test(s))
            .map(s => s.replace(/^html(\.layout-tv)?\s+/, '').replace(/^\.layout-tv\s+/, '')
                .replace(/:focus(?![-\w])/g, '.tb-pf').replace(/\.skinHeader\b/g, '.tb-pf-skin').replace(/\.itemDetailPage\b/g, '.tb-pf-detail').replace(/\.headerTabs\b/g, '.tb-pf-tabs'))
            .filter(s => !/^(html|:root|body)\b/.test(s))
            .map(s => '#tb_pv_tvfocus ' + s);
        if (sels.length) out += `${sels.join(', ')} { ${r.style.cssText} }\n`;
    }
    return out;
}

function updateTvFocusPreview(v, css) {
    const strip = document.getElementById('tb_pv_tvfocus');
    if (!strip) return;
    strip.style.display = previewMode === 'tv' ? '' : 'none';
    if (previewMode !== 'tv') return;
    let tag = document.getElementById('tb-pf-styles');
    if (!tag) { tag = document.createElement('style'); tag.id = 'tb-pf-styles'; document.head.appendChild(tag); }
    // TVs scale focused buttons up by 20–30%; a little is enough to show it here without overlapping.
    tag.textContent = tvFocusCss(TV_CLIENT_CSS) + tvFocusCss(css || buildCss(v))
        + '#tb_pv_tvfocus .tb-pf { transform: scale(1.08); position: relative; z-index: 1; }\n';
    strip.style.background = pageColour(v);
}
