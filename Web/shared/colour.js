// Colour maths shared by the theme builder (server and editor) and the runtime. Plain functions, no DOM.

// WCAG relative luminance and contrast ratio (1 to 21) of #rrggbb colours.
function luminance(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

function contrastRatio(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// The colour itself when it reads on the background (3:1, the WCAG minimum for large text and icons); otherwise
// mixed towards white or black, whichever gets there first.
function readableOn(hex, bg) {
    if (contrastRatio(hex, bg) >= 3) return hex;
    const dir = luminance(bg) < 0.18 ? 1 : -1;
    for (let t = 0.1; t <= 1.001; t += 0.1) {
        const c = shade(hex, dir * t);
        if (contrastRatio(c, bg) >= 3) return c;
    }
    return dir > 0 ? '#ffffff' : '#000000';
}

function rgba(hex, alpha) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    const n = m ? parseInt(m[1], 16) : 0;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

// "r g b", the format of the web client's --jf-palette-*Channel variables.
function channels(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    const n = m ? parseInt(m[1], 16) : 0;
    return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

// Mix a colour towards black (amount < 0) or white (amount > 0).
function shade(hex, amount) {
    const target = amount < 0 ? 0 : 255, t = Math.abs(amount);
    return '#' + channels(hex).split(' ').map(c => Math.round(Number(c) + (target - Number(c)) * t).toString(16).padStart(2, '0')).join('');
}

// Black or white, whichever has the higher WCAG contrast on the given background colour.
function contrastText(hex) {
    if (!/^#?[0-9a-f]{6}$/i.test(hex || '')) return '#ffffff';
    const lum = luminance(hex);
    return (lum + 0.05) / 0.05 > 1.05 / (lum + 0.05) ? '#000000' : '#ffffff';
}

// Every colour the theme derives from the accent. The served stylesheet refers to these as --tbt-* variables, so a new
// accent (from a title's artwork) only has to set this handful of variables instead of rebuilding the stylesheet.
function accentTokens(accent, bg) {
    const dark = shade(accent, -0.25), light = shade(accent, 0.3);
    // Focus on an accent submit button: a lighter accent, or a darker one when the accent is already pale.
    const focusShade = luminance(accent) > 0.5 ? dark : shade(accent, 0.2);
    return {
        main: accent,
        text: contrastText(accent),
        // TV focus on controls that are already accent inverts them: accent on light grey, or on near-black when the
        // accent is too pale to read on grey (yellow, mint, white).
        invert: contrastRatio(accent, '#f2f2f2') >= 3 ? '#f2f2f2' : '#141414',
        focus: focusShade,
        focusText: contrastText(focusShade),
        // Focused accent text on the page (tabs, icon buttons) that the accent alone might not make readable.
        onPage: readableOn(accent, bg),
        dark, light,
        channel: channels(accent), darkChannel: channels(dark), lightChannel: channels(light),
        a15: rgba(accent, 0.15), a16: rgba(accent, 0.16), a18: rgba(accent, 0.18), a20: rgba(accent, 0.2),
        a22: rgba(accent, 0.22), a26: rgba(accent, 0.26), a50: rgba(accent, 0.5)
    };
}

function pageColour(v) {
    return v.EnableOledBlack ? '#000000' : (v.BackgroundColor || '#101010');
}
