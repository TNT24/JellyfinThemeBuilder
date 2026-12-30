// Builds the theme's stylesheet from the settings, and holds the presets. Runs in the editor (live preview) and on the
// server (Engine/ThemeEngine.cs, through a JavaScript engine), so there is one source of truth. No DOM in here.

function watchedColorOf(v) {
    const accent = v.AccentColor || '#00a4dc';
    return v.LinkWatchedToAccent ? accent : (v.WatchedIndicatorColor || accent);
}

function badgeTextOf(v) {
    return v.AutoBadgeText ? contrastText(watchedColorOf(v)) : (v.BadgeTextColor || '#ffffff');
}

// Whole-app background layers, top first: accent glow, then the image under its darkening layer, then the
// gradient. Shared by the saved CSS and the editor preview.
function backgroundLayers(v, glow) {
    const s = Number(v.BgGradientStrength);
    const c1 = rgba(v.BgGradientColor1, s), c2 = rgba(v.BgGradientColor2, s);
    const layers = [];
    if (v.AppAccentGlow) layers.push(`radial-gradient(ellipse at top, ${glow || rgba(v.AccentColor, 0.22)} 0%, transparent 60%)`);
    if (v.AppBackgroundUrl) layers.push(`linear-gradient(rgba(0,0,0,${v.AppBackgroundDim}), rgba(0,0,0,${v.AppBackgroundDim}))`, `url('${cssStr(v.AppBackgroundUrl)}') center / cover no-repeat`);
    if (v.BgGradient === 'linear') layers.push(`linear-gradient(${Number(v.BgGradientAngle)}deg, ${c1} 0%, ${c2} 100%)`);
    if (v.BgGradient === 'radial') layers.push(`radial-gradient(ellipse at ${v.BgGradientPosition}, ${c1} 0%, ${c2} 75%)`);
    if (v.BgGradient === 'corners') layers.push(`radial-gradient(ellipse at top left, ${c1} 0%, transparent 55%)`, `radial-gradient(ellipse at bottom right, ${c2} 0%, transparent 55%)`);
    return layers;
}

// Positioning and layout options. Written without :is(), :has() or inset so older TVs keep every rule.
const POSTER_WIDTHS = {
    // Target card widths in em for each size; grids get as many per row as fit.
    portrait: { small: 8, large: 14, xlarge: 17.5 },
    backdrop: { small: 14, large: 24, xlarge: 30 },
    smallBackdrop: { small: 11, large: 18, xlarge: 22 }
};

function layoutCss(v) {
    const r = v.BorderRadius;
    let css = '';

    // Poster size. Scrolling rows get a fixed width; grids get "as many as fit" breakpoints
    // (card em ≈ media-query em, so N cards of T em fit from a viewport of about N × T em).
    const size = v.PosterSize;
    if (POSTER_WIDTHS.portrait[size]) {
        const shapes = [
            [['.portraitCard', '.squareCard'], ['.overflowPortraitCard', '.overflowSquareCard'], POSTER_WIDTHS.portrait[size]],
            [['.backdropCard'], ['.overflowBackdropCard'], POSTER_WIDTHS.backdrop[size]],
            [['.smallBackdropCard'], ['.overflowSmallBackdropCard'], POSTER_WIDTHS.smallBackdrop[size]]
        ];
        shapes.forEach(([grid, overflow, t]) => {
            css += `${overflow.join(', ')} { width: ${t}em !important; }\n`;
            const sel = grid.map(g => `.vertical-wrap > ${g}`).join(', ');
            css += `${sel} { width: 50% !important; }\n`;
            for (let n = 3; n * t <= 260; n++) css += `@media (min-width: ${n * t}em) { ${sel} { width: ${(100 / n).toFixed(4)}% !important; } }\n`;
            // TV text is 125% instead of 93%, so its cards are that much wider per em and fewer fit per row;
            // without this, TV grid posters came out smaller than the same size in TV rows.
            const tvSel = grid.map(g => `.layout-tv .vertical-wrap > ${g}`).join(', ');
            const tvT = t * 1.25 / 0.93;
            css += `${tvSel} { width: 50% !important; }\n`;
            for (let n = 3; n * tvT <= 260; n++) css += `@media (min-width: ${(n * tvT).toFixed(2)}em) { ${tvSel} { width: ${(100 / n).toFixed(4)}% !important; } }\n`;
        });
    }

    // Card titles on the poster: a dark fade at the bottom of the artwork, optionally only on hover / focus.
    if (v.CardTitlePosition === 'overlay' || v.CardTitlePosition === 'overlayHover') {
        const bare = '.card:not(.imageEditorCard) > .cardBox-bottompadded';
        css += `.cardBox { position: relative; }
.card:not(.imageEditorCard) .cardFooter { position: absolute !important; left: 0; right: 0; bottom: 0; z-index: 4; padding: 2.2em 0.6em 0.5em 0.6em !important; background: linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0)) !important; border-radius: 0 0 ${r}em ${r}em; pointer-events: none; }
.card:not(.imageEditorCard) .cardFooter .cardText { color: #fff !important; text-shadow: 0 1px 3px rgba(0,0,0,0.8); }
.card:not(.imageEditorCard) .cardFooter button, .card:not(.imageEditorCard) .cardFooter a { pointer-events: auto; }
/* Keep the progress bar visible above the fade, with the titles sitting just above it. */
.cardScalable { contain: none !important; }
.innerCardFooter.innerCardFooterClear { z-index: 5; }
.card:not(.imageEditorCard) .cardFooter { padding-bottom: ${v.ProgressPosition === 'inset' ? '1.6em' : '0.9em'} !important; }
/* TVs put a 0.5em focus border around the poster, so keep the fade inside the image. */
.card.show-focus:not(.show-animation):not(.imageEditorCard) .cardBox:not(.visualCardBox) .cardFooter { left: 0.5em !important; right: 0.5em !important; bottom: 0.5em !important; }
/* Ordinary posters have no footer element: their title lines follow the image in the card box. Lay image, fade and lines over each other on one grid. */
${bare} { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 1fr auto auto auto; }
${bare} > .cardScalable { grid-column: 1; grid-row: 1 / 5; }
${bare}::after { content: ''; grid-column: 1; grid-row: 1 / 5; align-self: end; height: 5.5em; max-height: 60%; z-index: 3; pointer-events: none; background: linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0)); border-radius: 0 0 ${r}em ${r}em; }
${bare} > .cardText { grid-column: 1; z-index: 4; padding-left: 0.6em; padding-right: 0.6em; color: #fff !important; text-shadow: 0 1px 3px rgba(0,0,0,0.8); pointer-events: none; }
${bare} > .cardText > * { pointer-events: auto; }
${bare} > .cardScalable + .cardText { grid-row: 2; }
${bare} > .cardScalable + .cardText + .cardText { grid-row: 3; }
${bare} > .cardScalable + .cardText + .cardText + .cardText { grid-row: 4; }
${bare} > .cardText:last-child { padding-bottom: ${v.ProgressPosition === 'inset' ? '1.6em' : '0.9em'}; }
.card.show-focus:not(.show-animation) > .cardBox-bottompadded::after { margin: 0.5em; }\n`;
        if (v.CardTitlePosition === 'overlayHover') {
            // Touch screens have no hover, so they keep the titles showing.
            css += `@media (hover: hover) and (pointer: fine) { .card:not(.imageEditorCard) .cardFooter { opacity: 0; transition: opacity 0.2s ease; } .card:hover .cardFooter, .card:focus-within .cardFooter { opacity: 1; } }
.layout-tv .card:not(.imageEditorCard) .cardFooter { opacity: 0; transition: opacity 0.2s ease; }
.layout-tv .card:focus .cardFooter { opacity: 1; }
@media (hover: hover) and (pointer: fine) { ${bare}::after, ${bare} > .cardText { opacity: 0; transition: opacity 0.2s ease; } .card:hover > .cardBox-bottompadded::after, .card:hover > .cardBox-bottompadded > .cardText, .card:focus-within > .cardBox-bottompadded::after, .card:focus-within > .cardBox-bottompadded > .cardText { opacity: 1 !important; } }
.layout-tv ${bare}::after, .layout-tv ${bare} > .cardText { opacity: 0; transition: opacity 0.2s ease; }
.layout-tv .card:focus > .cardBox-bottompadded::after, .layout-tv .card:focus > .cardBox-bottompadded > .cardText { opacity: 1 !important; }\n`;
        }
    }

    // Watched badge and progress bar.
    if (v.BadgePosition === 'topLeft') css += `.cardIndicators { left: 0.225em !important; right: auto !important; }\n`;
    if (v.ProgressPosition === 'inset') css += `.innerCardFooter.innerCardFooterClear { left: 8% !important; right: 8% !important; bottom: 7% !important; overflow: visible; }\n`;
    if (v.ProgressPosition === 'top') css += `.innerCardFooter.innerCardFooterClear { top: 0 !important; bottom: auto !important; }\n`;

    // Home screen row titles. Titles sit in .sectionTitleContainer-cards, or stand alone (My Media).
    const rowTitles = '.homeSectionsContainer .sectionTitleContainer, .homeSectionsContainer .sectionTitle-cards';
    if (v.HomeTitleAlign === 'center') css += `${rowTitles} { text-align: center !important; }\n`;
    if (Number(v.HomeTitleIndent) > 0) css += `.homeSectionsContainer .sectionTitle-cards, .homeSectionsContainer .sectionTitleContainer-cards > a { margin-left: ${v.HomeTitleIndent}em !important; }\n`;

    // Detail page: the poster floats beside the text, which is padded 32.45vw to make room for it.
    // Newer clients pad .detailRibbon and .detailPagePrimaryContent. Older ones (bundled in TV apps) pad
    // .detailPagePrimaryContainer (10.10, the one with .padded-left; in 10.11+ it holds the ribbon) and
    // .detailPageContent, which in 10.10 wraps .detailPagePrimaryContent, so that one mustn't pad again.
    const deskTv = (s) => `.layout-desktop .itemDetailPage ${s}, .layout-tv .itemDetailPage ${s}`;
    const textAreas = ['.detailRibbon', '.detailPagePrimaryContent', '.detailPagePrimaryContainer.padded-left', '.detailPageContent'].map(deskTv).join(', ');
    // TV layout: room between the top bar and the title, and around the buttons, where the focused one grows over its neighbours.
    css += `.layout-tv .itemDetailPage .detailRibbon { padding-top: 1.5em; }
.layout-tv .itemDetailPage .detailImageContainer .card { margin-top: 1.5em; }
.layout-tv .itemDetailPage .mainDetailButtons .detailButton { margin: 0 0.35em 0 0 !important; }
.layout-tv .itemDetailPage .mainDetailButtons .detailButton.show-focus:focus { transform: scale(1.06) !important; }\n`;
    // Posters have half an em around them there for the focus frame: start the rows that much earlier, so posters line up with headings.
    css += `.layout-tv .itemsContainer.scrollSlider, .layout-tv .itemsContainer-tv.scrollX, .layout-tv .itemsContainer.vertical-wrap:not(.centered), .layout-tv #childrenContent > .itemsContainer.vertical-list { margin-left: -0.5em; }
.layout-tv .card.show-focus:not(.show-animation) .cardBox > .cardText { margin-left: 0.5em; margin-right: 0.5em; }
/* A collection's rows and a channel's schedule sit inside an area that has the page's margin already. */
.itemDetailPage .programGuideSection .padded-left, .itemDetailPage .collectionItems .verticalSection > .padded-left, .itemDetailPage .collectionItems .verticalSection > .sectionTitleContainer.padded-left { padding-left: 0 !important; }
/* The player's top bar: a shade over the video, not a solid block. */
html .skinHeader.osdHeader { background: linear-gradient(to bottom, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 100%) !important; box-shadow: none !important; border: 0 !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
/* Episodes: three or four on a screen, not two. */
.layout-tv .itemDetailPage .listItemImage-large-tv { width: 20vw !important; height: 11.25vw !important; }\n`;
    if (v.HideDetailPoster || v.DetailPosterSide === 'right') css += `${deskTv('.detailPageContent .detailPagePrimaryContent')} { padding-left: 0 !important; padding-right: 0 !important; }\n`;
    if (v.HideDetailPoster) {
        // Without the poster, give its space back instead of leaving a gap. Phones: nor a tall one at the top of a page that has no
        // picture to put there (a poster would reach up into it).
        css += `.layout-mobile .itemDetailPage .itemBackdrop:not([style*="url"]) { height: 4.5em; }
${textAreas} { padding-left: 3.3% !important; padding-right: 3.3% !important; }
.layout-mobile .itemDetailPage .infoWrapper { padding-left: 0 !important; padding-right: 0 !important; }\n`;
    } else if (v.DetailPosterSide === 'right') {
        css += `${deskTv('.detailImageContainer .card')} { float: right !important; left: auto !important; }
.layout-desktop .itemDetailPage .detailImageContainer .card { right: 3.3% !important; }
.layout-tv .itemDetailPage .detailImageContainer .card { right: 5% !important; margin-right: 0 !important; margin-left: -25vw !important; }
${textAreas} { padding-left: 3.3% !important; padding-right: 32.45vw !important; }
.layout-desktop .itemDetailPage .detailLogo { right: auto !important; left: 25vw !important; }\n`;
    }
    if (v.DetailAlign === 'center') {
        css += `.itemDetailPage .nameContainer { align-items: center !important; text-align: center !important; }
.itemDetailPage .itemName { white-space: normal !important; text-align: center !important; }
.itemDetailPage .itemMiscInfo, .itemDetailPage .mainDetailButtons { justify-content: center !important; }
.layout-desktop .itemDetailPage .detailLogo { left: 50% !important; right: auto !important; transform: translateX(-50%); }\n`;
    }

    // Next Up on series pages: usually one episode as a small card in a wide empty row. Featured makes it a
    // large image with the episode details beside it (stacked on narrow screens). No flex gap: older TVs lack it.
    // Some web versions put the card text straight in the card box instead of a .cardFooter, so the text
    // column rules cover both.
    if (v.NextUpLayout === 'featured') {
        const nu = '.itemDetailPage .nextUpItems';
        const textCol = `${nu} .cardFooter, ${nu} .cardBox > .cardText`;
        // Size scales the whole card (the image keeps its share of it); the text stays its normal size.
        const nuWidth = Number((46 * Number(v.NextUpScale) / 100).toFixed(2));
        css += `${nu} > .card { width: 100% !important; max-width: ${nuWidth}em; }
${nu} > .card > .cardBox { display: flex; align-items: center; }
${nu} > .card > .cardBox::after { display: none; }
${nu} .cardScalable { flex: 0 0 45%; max-width: 45%; }
${textCol} { position: static !important; flex: 1 1 auto; min-width: 0; margin-left: 1.5em; padding: 0.8em 1.5em 0.8em 0 !important; background: none !important; opacity: 1 !important; }
${nu} .cardText { text-align: left !important; white-space: normal !important; font-size: 1.1em; line-height: 1.4; opacity: 0.8; }
${nu} .cardFooter .cardText { padding: 0.1em 0 !important; }
${nu} .cardText-first { font-size: 1.45em; font-weight: 600; opacity: 1; line-height: 1.25; margin-bottom: 0.5em; }
${nu} .cardBox > .cardText-first { margin-bottom: 0; }
@media (max-width: 40em) {
${nu} > .card > .cardBox { display: block; }
${nu} .cardScalable { max-width: none; }
${textCol} { margin: 0.8em 0 0 0; padding: 0 0.4em !important; }
}\n`;
    }

    // Edit Images and image search dialogs: their cards use the page's poster widths (a percentage of the
    // whole screen), which comes out tiny inside a dialog. Give each image type a fixed size instead, small
    // enough that a row of cards with their buttons fits in the dialog (an 18.5em-tall image filled it alone).
    // Each card's box has the poster spacing as side margin (2 × spacing in all), which the image doesn't fill,
    // so widths add it on top: card width = image height / image shape + spacing.
    // TV text (the em) is 125% instead of 93%, so the TV layout gets the picture sizes scaled back by that much and
    // shows them the same size on screen; the spacing is in that same em, so it isn't scaled.
    const gap = 2 * Number(v.GridSpacing);
    const imageSizes = (scope, k) => {
        const imgH = 11 * k;
        const n = (x) => Number(x.toFixed(3));
        const w = (ratio) => n(imgH * 100 / ratio + gap);
        const pick = (shape) => `${scope}.vertical-wrap > .imageEditorCard.${shape}Card`;
        // Search results keep a little more width for their provider / size / language lines under the picture.
        let out = `${pick('portrait')} { width: ${Math.max(w(150), n(10 * k))}em !important; max-width: 100%; }
${pick('square')} { width: ${w(100)}em !important; max-width: 100%; }
${pick('backdrop')} { width: ${w(56.25)}em !important; max-width: 100%; }
${pick('banner')} { width: ${n(30 * k)}em !important; max-width: 100%; }\n`;
        // Edit Images shows every type in the same 16:9 box, so a poster came out tiny between empty sides.
        // Give each image type (data-imagetype) a box of its own shape. Posters, discs and 16:9 images (the backdrop
        // rule above) share one height so a row of them lines up. Logos and banners are too wide for that height:
        // logos get about half of it, banners a fixed width.
        const ei = (types, width, ratio) => {
            const cards = types.map(t => `${scope}.vertical-wrap > .imageEditorCard.backdropCard[data-imagetype="${t}"]`);
            return `${cards.join(', ')} { width: ${width}em !important; max-width: 100%; }
${cards.map(c => `${c} .cardPadder-backdrop`).join(', ')} { padding-bottom: ${ratio}% !important; }\n`;
        };
        return out + ei(['Primary', 'Profile', 'Box', 'BoxRear'], w(150), 150) + ei(['Disc'], w(100), 100)
            + ei(['Logo'], n(imgH * 0.55 * 100 / 38 + gap), 38) + ei(['Banner'], n(30 * k), 18.5);
    };
    css += imageSizes('', 1) + imageSizes('.layout-tv ', 0.93 / 1.25);

    // Top bar spacing: extra side padding on top of each button's own (MUI icon buttons 8px, classic 0.556em;
    // MUI tab buttons 8px, MUI view tabs 16px, classic tabs 1.5em). Icon buttons become pills instead of ovals.
    const bp = Number(v.HeaderButtonPadding), tp = Number(v.HeaderTabPadding);
    if (bp > 0) css += `.MuiAppBar-root .MuiIconButton-root { padding-left: calc(8px + ${bp}em) !important; padding-right: calc(8px + ${bp}em) !important; border-radius: 999px !important; }
/* The profile button has no padding of its own (the picture fills it), so it only gets the extra. */
.MuiAppBar-root .MuiIconButton-root:has(.MuiAvatar-root) { padding-left: ${bp}em !important; padding-right: ${bp}em !important; }
.skinHeader .headerButton { padding-left: calc(0.556em + ${bp}em) !important; padding-right: calc(0.556em + ${bp}em) !important; border-radius: 999px !important; }\n`;
    if (tp > 0) css += `.MuiAppBar-root .MuiToolbar-root > .MuiStack-root .MuiButton-root { padding-left: calc(8px + ${tp}em) !important; padding-right: calc(8px + ${tp}em) !important; }
.MuiAppBar-root .MuiTab-root { padding-left: calc(16px + ${tp}em) !important; padding-right: calc(16px + ${tp}em) !important; }
.skinHeader .emby-tab-button { padding-left: calc(1.5em + ${tp}em) !important; padding-right: calc(1.5em + ${tp}em) !important; }\n`;

    // Top bar: logo and tabs centred. Newer layout: the logo + tabs group takes the free space between the menu
    // button and the icons and centres itself there, so it can never cover the search / cast / user buttons.
    // Classic (TV) header: centred tabs, and a centred title that lets clicks through to anything under it.
    // The floating capsule is for wide desktop windows (see barCss); TVs and small windows get this centred bar instead.
    if (v.TopBarLayout === 'centered' || v.TopBarLayout === 'floating') {
        css += `.MuiAppBar-root .MuiToolbar-root:first-child > .MuiStack-root { flex: 1 1 auto; min-width: 0; justify-content: center; }
.MuiAppBar-root .MuiToolbar-root:first-child > .MuiStack-root ~ .MuiBox-root { flex-grow: 0 !important; }
.skinHeader .headerTabs, .skinHeader .emby-tabs-slider { text-align: center !important; justify-content: center !important; }
/* On wide TVs the tab strip is only 55% wide and sits on the left; centre the strip itself too. */
.skinHeader .headerTabs { margin-left: auto !important; margin-right: auto !important; }
.skinHeader .headerLeft .pageTitle { position: absolute; left: 50%; transform: translateX(-50%); pointer-events: none; }
/* On wide screens (every TV) the tabs move up into the title's row, so a centred title sat on top of them.
   With tabs, the title stays on the left and the tabs take the centre. */
@media all and (min-width: 100em) { .withSectionTabs .skinHeader .headerLeft .pageTitle { position: static; transform: none; } }\n`;
    }
    return css;
}

// Text typed into an option, made safe inside a single-quoted CSS string (url('…'), font names).
// A stray quote or line break would otherwise end the string and drop the whole rule.
function cssStr(s) {
    return String(s).trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\r\n]+/g, ' ');
}

// With a title logo, the same name in text goes: the film or show's own, or the show's on its seasons and episodes (whose own
// name then leads). Albums keep theirs, as their logo is the artist's. nth-last-child(2): a name with only its original title after it.
// The show's name is also the way back to the show, so its link is laid over the logo: click it, or go up to it with the remote.
function namelessCss(v, pageText, where, width) {
    const names = `${where} .itemDetailPage .detailLogo:not(.hide) ~ .detailPageWrapperContainer .nameContainer >`;
    return `${names} .itemName:only-child { font-size: 0; margin: 0; }
${names} .withOriginalTitle:first-child:nth-last-child(2) { display: none !important; }
${where} .itemDetailPage .nameContainer { position: relative; }
${names} .parentName:first-child { position: absolute; bottom: calc(100% + 1vh); ${v.DetailAlign === 'center' ? 'left: 50%; transform: translateX(-50%);' : 'left: 0;'} width: ${width}; height: 17vh; margin: 0 !important; padding: 0 !important; font-size: 0 !important; z-index: 1; }
${names} .parentName:first-child bdi, ${names} .parentName:first-child a { display: block; width: 100%; height: 100%; margin: 0 !important; padding: 0 !important; background: none !important; transform: none !important; }
${names} .parentName:first-child a:focus { box-shadow: 0 0 0 2px ${rgba(pageText, 0.9)} !important; border-radius: 6px !important; outline: none !important; }
${names} .parentName:first-child + .itemName { font-size: 1.5em; margin-top: 0; }\n`;
}

// The details page without a Banner Style, in the TV layout. Computers show a dimmed picture with the title's logo across the top there;
// Jellyfin shows neither on TVs. The runtime loads the picture (tb-tv-art, see bannerCss).
function plainTvArtCss(v, bg, pageText) {
    const on = 'html.layout-tv.tb-details.tb-tv-art', left = v.HideDetailPoster || v.DetailPosterSide === 'right' ? '3.3%' : '32.45vw';
    let css = `${tvArtLayer(`linear-gradient(to top, ${rgba(bg, 0.97)} 20%, ${rgba(bg, 0.72)} 100%)`)}${tvBar('html.layout-tv.tb-tv-art', bg)}`;
    if (!v.HideDetailLogo && v.DetailAlign !== 'center') css += `${on} .itemDetailPage .detailLogo:not(.hide) { display: block !important; top: 6em; height: 15vh; width: 30vw; left: ${left} !important; right: auto !important; background-position: left bottom; }
${on} .itemDetailPage .detailLogo:not(.hide) ~ .detailPageWrapperContainer .detailRibbon { padding-top: calc(15vh + 2.8em) !important; }
${namelessCss(v, pageText, 'html.layout-tv.tb-tv-art', '30vw')}`;
    return css;
}

// The picture's own layer: it fills the screen and stays put while the page scrolls over it, which TVs draw cheaply.
function tvArtLayer(shade) {
    return `#tb-tv-art { display: none; position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: -1; pointer-events: none; background-position: center; background-size: cover; will-change: transform; }
html.layout-tv.tb-details.tb-tv-art #tb-tv-art { display: block; }
#tb-tv-art::after { content: ''; position: absolute; top: 0; right: 0; bottom: 0; left: 0; background: ${shade}; }
html { --tb-tv-picture: 1; }
html.layout-tv.tb-tv-art .backdropContainer { display: none; }
html.layout-tv.tb-tv-art .backgroundContainer { background: transparent !important; }\n`;
}

// The details page's banner in the streaming services' layouts. On desktop Jellyfin's own banner is only a gap that shows the shared,
// fixed backdrop layer dimmed to 14%; these make that layer the banner: at the top of the page, scrolling with it, undimmed
// except where the text sits.
// The runtime marks <html> with what is showing (tb-details, tb-art, tb-mui, tb-tv; see watchPage): TV apps that run the desktop
// layout can have browsers from before :has(), which kept the gap for the picture but dropped the picture.
function bannerCss(v, bg, pageText) {
    const nameless = (where, width) => namelessCss(v, pageText, where, width);
    const page = 'html:not(.layout-tv) .itemDetailPage', desk = 'html.tb-js.layout-desktop .itemDetailPage', style = v.BannerStyle;
    const details = 'html.tb-details.layout-desktop', bare = 'html.tb-details.layout-desktop:not(.tb-art) .itemDetailPage', dim = Number(v.BannerDim);
    const centred = v.DetailAlign === 'center', card = style === 'card';
    const fade = `linear-gradient(to bottom, #000 ${style === 'cinema' ? 60 : 50}%, transparent 100%)`, mask = m => `-webkit-mask-image: ${m}; mask-image: ${m};`;
    const both = `${details} .backdropContainer, ${details} .backgroundContainer.withBackdrop`;
    // Height of the picture, of the gap that makes room for it, how far the text reaches up into it, and where a title logo sits.
    const [high, gap, up, logo] = { hero: [74, 70, 28, 23], cinema: [100, 88, 34, 35], split: [74, 64, 28, 17], card: [66, 66, 0, 0] }[style];
    const side = to => `linear-gradient(to right, ${rgba(bg, 0.9)} 0%, ${rgba(bg, 0)} ${to}%)`, low = (a, to) => `linear-gradient(to top, ${rgba(bg, a)} 0%, ${rgba(bg, 0)} ${to}%)`;
    let css = `${page} .itemBackdrop { ${mask(fade)} }
${page} .detailRibbon { background: none !important; }
${page}.noBackdropTransparency .detailPageWrapperContainer { background: none !important; }
${both} { position: absolute !important; height: ${high}vh !important; }
${details} .backgroundContainer.withBackdrop { opacity: 1 !important; background: ${card ? '' : `linear-gradient(to bottom, ${rgba(bg, 0.65)} 0%, ${rgba(bg, 0)} 20%), `}${centred ? low(0.9, 75) : style === 'split' ? 'none' : `${low(card ? 0.75 : 0.4, 60)}, ${side(70)}`} !important; }
${desk} .itemBackdrop { height: ${gap}vh; }
${desk} .detailPageWrapperContainer { position: relative; margin-top: -${up}vh; }
${desk} .detailRibbon { flex-direction: column; align-items: ${centred ? 'center' : 'flex-start'}; height: auto; margin-top: 0; }
${desk} .infoWrapper { flex: 0 0 auto; }
${desk} .mainDetailButtons { margin: 0.6em 0 0 ${centred ? '0' : '-0.15em'}; }
${desk} .overview { max-width: 56em; font-size: 1.1em; line-height: 1.5; color: ${rgba(pageText, 0.87)}; }
/* The title's logo sits right above the details, in place of a plain title. */
${desk} .detailLogo { top: ${logo}vh; height: 17vh; ${centred ? 'background-position: center bottom;' : 'left: 3.3% !important; right: auto !important; background-position: left bottom;'} }
${v.HideDetailLogo ? '' : `/* Jellyfin drops the logo from smaller windows. */
${desk} .detailLogo:not(.hide) { display: block !important; }
${nameless('html.tb-js.layout-desktop', '25vw')}`}\n`;
    if (style === 'split') {
        // Older browsers know one mask at a time: they get the side fade, and the lower edge blends in through the overlay.
        const left = 'linear-gradient(to right, transparent 0%, #000 45%)';
        css += `${both} { left: 30% !important; width: auto !important; right: 0 !important; }
html.tb-docked.tb-details.layout-desktop .backdropContainer, html.tb-docked.tb-details.layout-desktop .backgroundContainer.withBackdrop { right: 440px !important; }
${details} .backdropContainer { -webkit-mask-image: ${left}, ${fade}; mask-image: ${left}, ${fade}; -webkit-mask-composite: source-in; mask-composite: intersect; }
${desk} .infoWrapper, ${desk} .overview { max-width: 44em; }\n`;
    } else if (card) {
        css += `${both} { top: 60px !important; left: 3.3% !important; right: 3.3% !important; width: auto !important; border-radius: 1em; overflow: hidden; }
html.tb-docked.tb-details.layout-desktop .backdropContainer, html.tb-docked.tb-details.layout-desktop .backgroundContainer.withBackdrop { right: calc(440px + 2.5%) !important; }
${details} .backgroundContainer.withBackdrop { box-shadow: inset 0 0 0 1px ${rgba(pageText, 0.22)}; }
/* The title and buttons stand on the card's lower edge, however tall they are; the rest starts below the card. */
${desk} .detailPageWrapperContainer .detailRibbon { position: absolute; left: 0; right: 0; bottom: 100%; padding: 0 6% 1.6em !important; }
${desk} .detailPagePrimaryContainer { position: static; }
${desk} .detailPagePrimaryContent { padding-top: 1.8em; }
${desk} .detailLogo { top: calc(${high - 17}vh - 9.5em); ${centred ? '' : 'left: 6% !important;'} }\n`;
    } else css += `${both} { ${mask(fade)} }\n`;
    // TVs: masks and filters make their graphics chips redraw the whole picture while scrolling. Plain gradients on top look the same.
    const tv = 'html.tb-tv.tb-details.layout-desktop', layers = [];
    if (dim > 0) layers.push(`linear-gradient(${rgba('#000000', dim)}, ${rgba('#000000', dim)})`);
    if (!card) layers.push(low(1, 45), `linear-gradient(to bottom, ${rgba(bg, 0.65)} 0%, ${rgba(bg, 0)} 20%)`);
    if (card) layers.push(low(0.75, 60));
    if (!centred) layers.push(style === 'split' ? `linear-gradient(to right, ${bg} 0%, ${rgba(bg, 0)} 45%)` : side(70));
    css += `${tv} .backdropContainer, ${tv} .backgroundContainer.withBackdrop { -webkit-mask-image: none; mask-image: none; }
${tv} .backgroundContainer.withBackdrop { background: ${layers.join(', ')} !important; }
html.tb-tv .itemDetailPage .itemBackdrop { -webkit-mask-image: none; mask-image: none; }
html.tb-tv.layout-desktop .itemDetailPage .itemBackdrop::after { content: none !important; }\n`;
    // TV layout: Jellyfin shows no banner there, so the runtime puts the picture on a layer of its own (tb-tv-art, see tvPicture).
    const wide = style === 'split' ? `linear-gradient(to right, ${bg} 25%, ${rgba(bg, 0.35)} 75%)` : `linear-gradient(to right, ${rgba(bg, 0.94)} 0%, ${rgba(bg, 0.3)} 75%)`;
    css += `${tvArtLayer(`${dim > 0 ? `linear-gradient(${rgba('#000000', dim)}, ${rgba('#000000', dim)}), ` : ''}linear-gradient(to top, ${rgba(bg, 0.95)} 0%, ${rgba(bg, 0)} 65%), ${centred ? rgba(bg, 0.55) + ' none' : wide}`)}html.layout-tv.tb-details.tb-tv-art .itemDetailPage .detailRibbon { padding-top: 26vh !important; }
/* The title's logo in place of a plain title, right above the details, as on computers. */
${v.HideDetailLogo ? '' : `html.layout-tv.tb-tv-art .itemDetailPage .detailLogo:not(.hide) { display: block !important; top: calc(3.6em + 8vh); height: 17vh; width: 30vw; ${centred ? 'left: 50% !important; right: auto !important; transform: translateX(-50%); background-position: center bottom;' : 'left: 3.3% !important; right: auto !important; background-position: left bottom;'} }
${nameless('html.layout-tv.tb-tv-art', '30vw')}`}
.layout-tv .itemDetailPage .mainDetailButtons { margin: 1em 0 0.4em; }
.layout-tv .itemDetailPage .overview { max-width: 50em; line-height: 1.5; color: ${rgba(pageText, 0.87)}; }
${tvBar('html.layout-tv.tb-tv-art', bg)}`;
    // No backdrop to show: no tall empty space either.
    css += `${bare} .itemBackdrop { height: ${card ? 34 : up + 22}vh; }
${bare} .detailLogo { top: ${card ? '6vh' : '4vh'}; }\n`;
    if (card) css += `${bare} .detailPageWrapperContainer .detailRibbon { padding-left: 3.3% !important; padding-right: 3.3% !important; }\n`;
    return css;
}

// The TV layout's top bar over a picture.
function tvBar(where, bg) {
    return `${where} .skinHeader { background: linear-gradient(to bottom, ${rgba(bg, 0.7)} 0%, ${rgba(bg, 0)} 100%) !important; box-shadow: none !important; }\n`;
}

// The Seasonal Picks Banner plugin's banner on Home, in the same layouts. Its own edge-to-edge mode is left alone.
function homeBannerCss(v, bg) {
    const home = 'html.tb-js.layout-desktop .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer.seasonalPicksBannerAdded', banner = `${home} .seasonalPicksBannerContainer`;
    const style = v.HomeBannerStyle, card = style === 'card', high = { full: 72, tall: 92, split: 66, card: 70 }[style];
    const slide = `${banner} .seasonalPicksBannerItemBanner`, shade = (a, to) => `linear-gradient(to right, ${rgba(bg, a)} 0%, ${rgba(bg, 0)} ${to}%)`;
    let css = `${banner} .splide__track, ${slide} { height: ${high}vh !important; }
${banner} .sectionTitle-cards { display: none !important; }
${slide} .seasonalPicksBannerContent { padding: ${card ? '3em 3.5%' : style === 'split' ? '5em 3.3% 4em' : '5em 3.3% 8.5em'} !important; background: ${style === 'split' ? 'none' : `${shade(0.85, 60)}, linear-gradient(to top, ${rgba(bg, card ? 0.6 : 0)} 0%, ${rgba(bg, 0)} 50%)`} !important; }
${slide} .seasonalPicksBannerContent > :first-child { margin-top: auto !important; }
${slide} .seasonalPicksBannerButtons { margin-top: 1.2em !important; }
${slide} .seasonalPicksBannerItemLogo { max-width: 34vw !important; max-width: min(34vw, 30em) !important; max-height: 32% !important; object-fit: contain; object-position: left bottom; }
${slide} .seasonalPicksBannerItemOverview { font-size: 1.1em; }\n`;
    if (card) {
        css += `${banner} .splide__track { border-radius: 1em; box-shadow: 0 0 0 1px ${rgba(contrastText(bg), 0.22)}, 0 1em 3em rgba(0,0,0,0.5); }\n`;
    } else {
        const fade = 'linear-gradient(to bottom, #000 72%, transparent 100%)', left = 'linear-gradient(to right, transparent 0%, #000 40%)';
        // The newer clients' top bar is part of the page's flow; reach up behind it. Usually 48px, more with large text: the runtime
        // measures it. TVs never get the side rail, so there the bar is always on top.
        const bar = 'calc(-1 * var(--tb-bar, 48px))';
        css += `${home} { margin-top: 0 !important; }
.homeSectionsContainer.seasonalPicksBannerAdded > .verticalSection.seasonalPicksBannerContainer { overflow: hidden; }
${banner}.seasonalPicksBannerContainer { padding-left: 0 !important; padding-right: 0 !important; margin-top: 0 !important; margin-bottom: 0.5em !important; }
${banner} .splide__track { border-radius: 0 !important; }
${style === 'split' ? '' : `${slide} .seasonalPicksBannerBackdrop { -webkit-mask-image: ${fade}; mask-image: ${fade}; }\n`}${banner} .seasonalPicksBannerScrollButtonsContainer { right: 2.5%; top: 45%; }
html.tb-mui.layout-desktop body .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer.seasonalPicksBannerAdded { margin-top: ${v.TopBarLayout === 'side' ? '0' : bar} !important; }\n`;
        if (v.TopBarLayout === 'side') css += `html.tb-tv.tb-mui.layout-desktop body .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer.seasonalPicksBannerAdded { margin-top: ${bar} !important; }\n`;
        if (style === 'split') css += `${slide} .seasonalPicksBannerBackdrop { left: 32% !important; -webkit-mask-image: ${left}, ${fade}; mask-image: ${left}, ${fade}; -webkit-mask-composite: source-in; mask-composite: intersect; }
${slide} .seasonalPicksBannerContent > * { max-width: 40%; }\n`;
        // TVs: gradients instead of masks, as on the details page.
        const low = `linear-gradient(to top, ${bg} 0%, ${rgba(bg, 0)} 32%)`;
        css += `html.tb-tv${slide.slice(4)} .seasonalPicksBannerBackdrop { -webkit-mask-image: none; mask-image: none; }
html.tb-tv${slide.slice(4)} .seasonalPicksBannerContent { box-shadow: inset 0 -3px 0 ${bg}; background: ${low}, ${style === 'split' ? `linear-gradient(to right, ${bg} 32%, ${rgba(bg, 0)} 62%)` : shade(0.85, 60)} !important; }\n`;
    }
    // The TV layout gets the same banner. Its top bar is a different one, which scrolls away with the page: the page leaves 6.7em for it.
    css += css.split('\n').filter(l => l && !l.includes('.tb-mui')).join('\n').split('.layout-desktop').join('.layout-tv') + '\n';
    // Banner sections have no side margins in the TV layout, and the framed picture needs them.
    if (card) css += `${banner.split('.layout-desktop').join('.layout-tv')} { padding-left: 3.3% !important; padding-right: 3.3% !important; margin-top: -1.8em !important; }\n`;
    // Without a mask the banner ends in the page's colour, and a gradient page is another shade there: blend it in below.
    if (!card) css += `html.tb-js.layout-tv .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer.seasonalPicksBannerAdded { position: relative; }
html.tb-js.layout-tv .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer.seasonalPicksBannerAdded::before { content: ''; position: absolute; top: ${high}vh; left: 0; right: 0; height: 40vh; z-index: -1; pointer-events: none; background: linear-gradient(to bottom, ${bg}, ${rgba(bg, 0)}); }
/* A banner that ends between two pixels lets a line of the picture through. */
html.tb-js.layout-tv .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer.seasonalPicksBannerAdded::after { content: ''; position: absolute; top: calc(${high}vh - 4px); left: 0; right: 0; height: 7px; z-index: 1; pointer-events: none; background: ${bg}; }
html.tb-js.layout-tv .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer.seasonalPicksBannerAdded { margin-top: -6.7em !important; }
${tvBar('html.layout-tv.tb-home-art', bg)}`;
    return css;
}

// Top bars that aren't bars. Newer clients on a desktop-sized window only, and only with the library links in them: not the
// dashboard, the login page or the player. Everything else keeps the ordinary bar, and so do TVs: these need a mouse to be at their best.
function barCss(v) {
    const links = ':has(.MuiStack-root > .MuiButton-root + .MuiButton-root)', body = '.layout-desktop:not(.tb-tv) body:not(.dashboardDocument)';
    const bar = `${body} .MuiAppBar-root${links}`, main = `${bar} > .MuiToolbar-root:first-child`, stack = `${main} > .MuiStack-root`;
    const railed = `${body}:has(.MuiAppBar-root .MuiStack-root > .MuiButton-root + .MuiButton-root)`;   // no :has() inside :has()
    const text = contrastText(v.HeaderColor), glass = `background-color: ${rgba(v.HeaderColor, v.HeaderOpacity)}; -webkit-backdrop-filter: blur(${v.HeaderBlur}px); backdrop-filter: blur(${v.HeaderBlur}px);`;
    const clear = 'background: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; box-shadow: none !important;';
    if (v.TopBarLayout === 'floating') {
        return `@media (min-width: 1200px) {
html${bar} { ${clear} pointer-events: none; }
${bar} > * > * { pointer-events: auto; }
${stack} { position: absolute; left: 50%; top: 6px; transform: translateX(-50%); padding: 0 6px; border-radius: 10em; box-shadow: inset 0 0 0 1px ${rgba(text, 0.12)}, 0 6px 24px rgba(0,0,0,0.35); ${glass} }
${stack} > .MuiButton-root { min-height: 32px; height: 32px; margin-top: 4px; margin-bottom: 4px; padding: 0 1.1em; border-radius: 10em; }
${main} > .MuiBox-root { flex-grow: 0; }
${main} > .MuiBox-root:nth-last-child(2) { margin-left: auto; margin-right: 0.5em; border-radius: 10em; ${glass} }
${bar} > .MuiToolbar-root:nth-child(2) { margin-top: 8px; ${glass} }
}\n`;
    }
    // The rail: icons only, opening to show the names while the mouse (or keyboard focus) is in it.
    const open = s => `${bar}:hover${s}, ${bar}:focus-within${s}`, item = `${stack} > .MuiButton-root`;
    return `@media (min-width: 900px) {
html${bar} { top: 0 !important; bottom: 0; left: 0 !important; right: auto !important; width: 76px !important; height: 100vh; overflow: hidden; border-radius: 0; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; box-shadow: none !important; background: linear-gradient(to right, ${rgba(v.HeaderColor, 0.92)}, ${rgba(v.HeaderColor, 0.55)}) !important; transition: width 0.2s ease; }
html${bar}:hover, html${bar}:focus-within { width: 240px !important; background: ${rgba(v.HeaderColor, 0.97)} !important; }
${main} { flex-direction: column; flex-wrap: nowrap; align-items: stretch; height: 100%; padding: 18px 0 !important; }
${stack} { flex-direction: column; margin: 0 0 auto; }
${item} { justify-content: flex-start; width: 240px; height: 48px; min-height: 48px; margin: 2px 0 !important; padding: 0 0 0 26px !important; border-radius: 0 !important; background: none !important; box-shadow: none !important; white-space: nowrap; font-size: 1em; }
${item}:first-child { padding-left: 22px !important; margin-bottom: 26px !important; }
${item} .MuiButton-startIcon { display: inline-flex !important; margin: 0 26px 0 0; }
${item} .MuiButton-startIcon > .MuiSvgIcon-root { font-size: 24px; }
${item}:hover .MuiSvgIcon-root { transform: scale(1.15); }
${main} > .MuiBox-root { display: flex; flex-direction: column; align-items: flex-start; flex-grow: 0; padding-left: 15px; }
${railed} main { margin-left: 76px; width: calc(100% - 76px) !important; }
/* The bar's spacer follows the bar's height; only a library's toolbar still needs room. */
${railed} .MuiAppBar-root ~ div[aria-hidden="true"] { height: 0 !important; }
${railed}:has(.MuiAppBar-root > .MuiToolbar-root:nth-child(2)) .MuiAppBar-root ~ div[aria-hidden="true"] { height: 48px !important; }
${railed} .homePage .homeSectionsContainer { margin-top: 0 !important; padding-top: ${v.HomeBannerStyle === 'default' || v.HomeBannerStyle === 'card' ? '1.5em' : '0'} !important; }
/* A library's own toolbar lives in the bar as well: put it back across the top. */
${bar} > .MuiToolbar-root:nth-child(2) { position: fixed; top: 0; left: 76px; right: 0; background-color: ${rgba(v.HeaderColor, 0.95)}; }
html.tb-docked body .MuiAppBar-root${links} > .MuiToolbar-root:nth-child(2) { right: 440px; }
}\n`;
}

// Looks borrowed from streaming apps: the hero banner, how the top bar marks the current page, bright titles, plain links.
function styleCss(v, bg) {
    const pageText = contrastText(bg);
    let css = '';
    if (v.BannerStyle !== 'default') css += bannerCss(v, bg, pageText);
    else if (!v.TvPlainBackground) css += plainTvArtCss(v, bg, pageText);
    if (v.HomeBannerStyle !== 'default') css += homeBannerCss(v, bg);
    else css += `.layout-tv .homePage :not(.seasonalPicksBannerHeroMode) > .homeSectionsContainer .seasonalPicksBannerItemBanner .seasonalPicksBannerContent { padding-left: 3.3%; padding-right: 3.3%; }\n`;
    if (v.TopBarLayout === 'floating' || v.TopBarLayout === 'side') css += barCss(v);
    if (v.LibraryTiles === 'chips') {
        ['CollectionFolder', 'UserView'].forEach(type => {
            const tile = `html:not(.layout-tv) .homeSectionsContainer .card[data-type="${type}"]`;
            css += `${tile} { width: auto !important; min-width: 0 !important; }
${tile} .cardBox { display: block !important; margin: 0 0.6em 0 0 !important; transform: none !important; }
${tile} .cardBox::after, ${tile} .cardScalable, ${tile} .cardText:not(.cardText-first), ${tile} .cardFooter .btnCardOptions { display: none !important; }
${tile} .cardFooter { display: block !important; position: static !important; opacity: 1 !important; padding: 0 !important; background: none !important; }
${tile} .cardText-first { display: block !important; opacity: 1 !important; padding: 0 !important; margin: 0 !important; text-shadow: none !important; }
${tile} .cardText-first > * { display: block; margin: 0 !important; padding: 0.55em 1.3em !important; border: 1px solid ${rgba(pageText, 0.35)}; border-radius: 10em; color: ${pageText} !important; font-weight: 600; transition: background-color 0.15s, color 0.15s; pointer-events: auto; }
${tile} .cardText-first > *:hover, ${tile} .cardText-first > *:focus, ${tile}:focus .cardText-first > * { background-color: ${pageText}; color: ${contrastText(pageText)} !important; }\n`;
        });
    }
    if (v.NavStyle !== 'accent') {
        const text = contrastText(v.HeaderColor), nav = '.MuiAppBar-root .MuiToolbar-root > .MuiStack-root > .MuiButton-root:not(:first-child)';
        const tab = '.headerTabs .emby-tab-button', now = `${nav}.MuiButton-textPrimary, .headerTabs .emby-tab-button-active`;
        css += `${nav}, ${tab} { color: ${rgba(text, 0.72)} !important; }
${nav}:hover, ${tab}:hover { color: ${text} !important; background-color: transparent !important; }
${now} { color: ${text} !important; font-weight: 700 !important; box-shadow: ${v.NavStyle === 'underline' ? `inset 0 -2px 0 ${text}` : 'none'} !important; }\n`;
        if (v.NavStyle === 'solid') css += `${now} { background-color: ${text} !important; color: ${contrastText(text)} !important; border-radius: 10em !important; }\n`;
        if (v.NavStyle === 'pill') css += `${now} { background-color: ${rgba(text, 0.2)} !important; border-radius: 10em !important; }\n`;
        if (v.NavStyle === 'underline') css += `${now} { border-radius: 0 !important; }\n`;
        // TV layout: a solid tab is how you see where the remote is, so the selected one is only tinted until it has focus.
        // The capsule goes around the name: a tab is as tall as the bar, which cut off its top and bottom.
        const tvTab = 'html.layout-tv .headerTabs .emby-tab-button', name = '> .emby-button-foreground';
        css += `${tvTab} ${name} { padding: 0.35em 1em; margin: -0.35em -1em; border-radius: 10em; }\n`;
        if (v.NavStyle === 'solid' || v.NavStyle === 'pill') css += `${tvTab}-active { background: transparent !important; color: ${text} !important; }
${tvTab}-active ${name} { background-color: ${rgba(text, 0.2)}; }\n`;
        css += `${tvTab}.show-focus:focus { background: transparent !important; box-shadow: none !important; transform: none !important; color: ${contrastText(text)} !important; }
${tvTab}.show-focus:focus ${name} { background-color: ${text}; }\n`;
    }
    if (v.HideNavIcons) css += `.MuiAppBar-root .MuiToolbar-root > .MuiStack-root > .MuiButton-root:not(:first-child) .MuiButton-startIcon { display: none !important; }\n`;
    if (v.BrightTitles) css += `.sectionTitle, .sectionTitleTextButton, .itemDetailPage .itemName, .itemDetailPage .parentName, .itemDetailPage .itemName a, .itemDetailPage .parentName a { color: ${pageText} !important; font-weight: 700 !important; }
.itemDetailPage .listItemBodyText:not(.secondary):not(.listItem-overview) { color: ${pageText}; }
.cardText-first { color: ${pageText}; }\n`;
    // Episode stills and part-watched titles rarely have their name in the picture, so these keep it when names are hidden or
    // only show on hover. (Part-watched ones only in home rows: in a library grid a few named posters look like a mistake.)
    if (v.KeepEpisodeNames && (v.HideCardTitles || v.CardTitlePosition === 'overlayHover')) {
        ['.card[data-type="Episode"]', '.homeSectionsContainer .card.overflowBackdropCard[data-positionticks]:not([data-positionticks="0"])'].forEach(card => {
            css += v.HideCardTitles
                ? `${card} .cardBox > .cardText { display: block !important; }\n${card} .cardFooter { display: block !important; }\n`
                : `html ${card} > .cardBox-bottompadded::after, html ${card} > .cardBox-bottompadded > .cardText, html ${card} .cardFooter { opacity: 1 !important; }\n`;
        });
    }
    // TV apps that run the desktop layout draw the remote's focus as a Jellyfin blue outline; follow the theme instead.
    const ring = v.EnableHoverGlow && !v.LinkGlowToAccent ? v.GlowColor : readableOn(v.AccentColor, bg);
    css += `html.tb-tv:not(.layout-tv) :focus { outline-color: ${ring} !important; }
html.tb-tv:not(.layout-tv) .card:focus .cardBox { outline-color: ${ring}; border-radius: ${v.BorderRadius}em; }\n`;
    if (v.HideUnwatchedCount) css += `.cardIndicators .countIndicator, .listItemIndicators .countIndicator { display: none !important; }\n`;
    // Standard TV apps bundle older clients with other markup, so on TVs only where the runtime (tb-js) is.
    if (v.DescriptionFirst) {
        const inOrder = (s) => `html:not(.layout-tv) .itemDetailPage .detailPagePrimaryContent > .detailSection${s}, html.tb-js.layout-tv .itemDetailPage .detailPagePrimaryContent > .detailSection${s}`;
        css += `${inOrder('')} { display: flex; flex-direction: column; }
${inOrder(' > *')} { order: 3; min-width: 0; }
${inOrder(' > .detailSectionContent')} { order: 0; }
${inOrder(' > .trackSelections')} { order: 1; }
${inOrder(' > .itemDetailsGroup')} { order: 2; }\n`;
    }
    // The other Play buttons go with a solid Play button that has its own colour: the home banners' and a library's Play All.
    if (v.FilledPlayButton && !v.LinkPlayToAccent) {
        const c = v.PlayButtonColor, text = contrastText(c);
        css += `html:not(.layout-tv) .editorsChoiceContainer .button-submit, html:not(.layout-tv) .seasonalPicksBannerContainer .button-submit { background-color: ${c} !important; color: ${text} !important; }
/* TVs: solid only with the remote on it (below), as on the details page. */
html.layout-tv .seasonalPicksBannerContainer .seasonalPicksBannerPlayButton:focus { background-color: ${c} !important; color: ${text} !important; box-shadow: none !important; }
html:not(.layout-tv) .MuiButtonGroup-root:has([data-testid="PlayArrowIcon"], [data-testid="ShuffleIcon"]) > .MuiButton-containedPrimary { background-color: ${c} !important; color: ${text} !important; border-color: ${rgba(text, 0.2)} !important; }\n`;
    }
    // The banner's Play button on TVs has no colour of its own and looked switched off until the remote was on it.
    css += `html.layout-tv .seasonalPicksBannerContainer .seasonalPicksBannerPlayButton:not(:focus) { background-color: ${rgba(contrastText(bg), 0.15)} !important; color: ${contrastText(bg)} !important; box-shadow: inset 0 0 0 0.12em ${contrastText(bg)} !important; opacity: 1 !important; }\n`;
    if (v.PlainLinks) css += `.itemDetailPage .itemDetailsGroup a, .itemDetailPage .itemExternalLinks a, .itemDetailPage .itemGenres a, .itemDetailPage .itemTags a, .itemDetailPage #itemBirthLocation a, .itemDetailPage .overview-expand { color: ${rgba(pageText, 0.87)} !important; font-weight: 400 !important; }\n`;
    return css;
}

// The whole stylesheet for a set of settings: the live preview, the served style.css and the TV apps' Custom CSS copy.
// useVars: write colours that come from the accent as --tbt-* variables (style.css, see accentTokens). Without it they
// are written out in full, for the Custom CSS copy: the oldest TV browsers don't know variables.
function buildCss(v, useVars) {
    const tokens = accentTokens(v.AccentColor || '#00a4dc', pageColour(v));
    const t = {};
    Object.keys(tokens).forEach(k => { t[k] = useVars ? `var(--tbt-${k})` : tokens[k]; });
    const accent = t.main, accentText = t.text;
    const bg = pageColour(v);
    const surface = v.EnableOledBlack ? '#0a0a0a' : (v.SurfaceColor || '#202020');
    const watched = v.LinkWatchedToAccent ? accent : watchedColorOf(v);
    const badgeText = v.LinkWatchedToAccent && v.AutoBadgeText ? accentText : badgeTextOf(v);
    const tracker = v.LinkProgressToAccent ? accent : v.ProgressTrackerColor;
    const playedTick = v.LinkPlayedToAccent ? accent : v.CardButtonPlayedColor;
    const glow = v.LinkGlowToAccent ? accent : v.GlowColor;
    const r = v.BorderRadius;
    let css = '';

    // @import must come before every other rule.
    if (v.CustomFontFamily) {
        const fontUrl = encodeURIComponent(v.CustomFontFamily.trim()).replace(/%20/g, '+');
        css += `@import url('https://fonts.googleapis.com/css2?family=${fontUrl}:wght@300;400;500;700&display=swap');\n`;
    }

    if (useVars) css += `:root { ${Object.keys(tokens).map(k => `--tbt-${k}: ${tokens[k]};`).join(' ')} }\n`;

    css += `
/* Page colour goes on <html> only. The web client forces <body> transparent, and .backgroundContainer
   is a full-screen fixed layer with no z-index, so painting it solid covers the page content
   (item detail pages turned black). */
html { background-color: ${bg} !important; }
.mainDrawer, .dialog, .actionSheet, .MuiPaper-root { background-color: ${surface} !important; }
/* Dialog headers / footers and settings lists (#202020 in older clients). TV dialog footers stay see-through. */
.formDialogHeader:not(.formDialogHeader-clear), html:not(.layout-tv) .formDialogFooter:not(.formDialogFooter-clear), .paperList, .collapseContent { background-color: ${surface} !important; }
/* Older clients (the ones TV apps bundle) paint this full-screen layer #101010 over <html>, hiding the page
   colour, background image and gradient. See-through lets <html> show; backdrop dimming (.withBackdrop) stays. */
.backgroundContainer:not(.withBackdrop) { background: transparent !important; }
/* The playing-now bar at the bottom and pop-up messages follow the menu colour too. */
.appfooter, .playlistSectionButton { background: ${surface} !important; }
.toast { background: ${surface} !important; color: ${contrastText(surface)} !important; }
.skinHeader, .MuiAppBar-root { background-color: ${rgba(v.HeaderColor, v.HeaderOpacity)} !important; background-image: none !important; backdrop-filter: blur(${v.HeaderBlur}px) !important; -webkit-backdrop-filter: blur(${v.HeaderBlur}px) !important; }
/* The TV top bar scrolls with the page instead of floating over it, so a blur only costs TV graphics power. */
.layout-tv .skinHeader { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }

.button-submit, .raised.button-submit, .navMenuOption-selected { background-color: ${accent} !important; }
.button-submit, .raised.button-submit, .navMenuOption-selected, .navMenuOption-selected * { color: ${accentText} !important; }
.emby-tab-button-active, .emby-tab-button.emby-button-foreground, .button-link, .paper-icon-button-light:hover:not(:disabled) { color: ${accent} !important; }
.emby-checkbox:checked + span + .checkboxOutline { background-color: ${accent} !important; border-color: ${accent} !important; }
/* The tick is always white in the web client; on a light accent it vanished. */
.emby-checkbox:checked + span + .checkboxOutline .checkboxIcon { color: ${accentText} !important; }
.emby-input:focus, .emby-select-withcolor:focus, .emby-textarea:focus { border-color: ${accent} !important; }
::selection { background: ${accent}; color: #fff; }

/* Remote/keyboard focus (TV layout). Newer clients take the colour from this variable; TV apps bundle
   older clients with the blue hard-coded, so the focus rules are recoloured explicitly as well. */
:root { --jf-palette-secondary-main: ${accent} !important; --jf-palette-secondary-contrastText: ${accentText} !important; }
/* The web client's main colour, used by the newer settings pages, MUI controls and many legacy rules. */
:root { --jf-palette-primary-main: ${accent} !important; --jf-palette-primary-mainChannel: ${t.channel} !important;
  --jf-palette-primary-dark: ${t.dark} !important; --jf-palette-primary-darkChannel: ${t.darkChannel} !important;
  --jf-palette-primary-light: ${t.light} !important; --jf-palette-primary-lightChannel: ${t.lightChannel} !important;
  --jf-palette-primary-contrastText: ${accentText} !important; --jf-palette-secondary-mainChannel: ${t.channel} !important; }
.itemSelectionPanel { border-color: ${accent} !important; }
/* More controls the older clients bundled in TV apps colour blue directly. */
.selectionCommandsPanel, .emby-button.detailFloatingButton { background-color: ${accent} !important; color: ${accentText} !important; }
.layout-tv .emby-button.detailFloatingButton:focus { background-color: ${t.invert} !important; color: ${accent} !important; }
.upNextDialog-countdownText, .buttonActive, .inputLabelFocused, .selectLabelFocused, .textareaLabelFocused { color: ${accent} !important; }
@media (hover: hover) and (pointer: fine) { .emby-tab-button:hover, .button-flat:hover { color: ${accent} !important; } .paper-icon-button-light:hover:not(:disabled) { background-color: ${t.a20} !important; } }
.paper-icon-button-light:active:not(:disabled) { color: ${accent} !important; background-color: ${t.a20} !important; }
/* Live TV guide: focused programme / channel and the date tabs (hard-coded blue in the TV apps' clients). */
html .guide-channelHeaderCell:focus, html .programCell:focus { background-color: ${accent} !important; color: ${accentText} !important; }
html .guide-date-tab-button.emby-tab-button-active, html .guide-date-tab-button:focus:not(.show-focus) { color: ${accent} !important; }
html .card:focus .cardBox.visualCardBox, html .card:focus .cardBox:not(.visualCardBox) .cardScalable { border-color: ${accent} !important; }
html .emby-button.show-focus:focus, html .emby-select-tv-withcolor:focus, html .alphaPickerButton-tv:focus { background-color: ${accent} !important; color: ${accentText} !important; }
/* Keyboard focus in browsers (TVs mark remote focus with show-focus instead). Plain :focus also matched a clicked
   button, which stayed accent until you clicked elsewhere. Own rule: TVs before Chrome 86 don't know :focus-visible. */
html .button-submit:focus-visible, html .raised:focus-visible, html .fab:focus-visible { background-color: ${accent} !important; color: ${accentText} !important; }
/* Submit buttons are already accent, so their focus is a lighter accent (darker for a pale one), or it can't be seen. */
html .emby-button.button-submit.show-focus:focus { background-color: ${t.focus} !important; color: ${t.focusText} !important; }
html .raised.button-submit:focus-visible { background-color: ${t.focus} !important; color: ${t.focusText} !important; }
/* Accent text on the page: lightened (or darkened) when the accent itself is too close to the page colour to read. */
html .paper-icon-button-light.show-focus:focus, html .emby-tab-button.show-focus:focus { color: ${t.onPage} !important; }
/* Header tabs are emby-buttons too, so the solid fill above landed under their accent text and hid it (TV top bar).
   They focus as accent text on no background, the web client's own look. */
html .emby-tab-button.show-focus:focus { background: transparent !important; }
/* Live TV date tabs focus solid. After the tab rules above, which would otherwise colour their text accent too. */
html .guide-date-tab-button.show-focus:focus { background-color: ${accent} !important; color: ${accentText} !important; }
html .emby-checkbox:focus:not(:checked) + span + .checkboxOutline { border-color: ${accent} !important; }
/* Controls the web client colours blue directly (no variable): toggle switches, radio buttons, list icons. */
.mdl-switch__input:checked + .mdl-switch__label + .mdl-switch__trackContainer > .mdl-switch__track { background: ${t.a50} !important; }
.mdl-switch__input:checked + .mdl-switch__label + .mdl-switch__trackContainer > .mdl-switch__thumb { background: ${accent} !important; }
.mdl-switch__input:checked:focus + .mdl-switch__label + .mdl-switch__trackContainer .mdl-switch__focus-helper { background-color: ${t.a26} !important; box-shadow: 0 0 0 1.39em ${t.a26} !important; }
.mdl-radio__button:checked + .mdl-radio__circles .mdl-radio__inner-circle, .mdl-radio.show-focus .mdl-radio__button:focus + .mdl-radio__circles .mdl-radio__outer-circle,
.mdl-radio.show-focus .mdl-radio__button:focus + .mdl-radio__circles .mdl-radio__inner-circle { color: ${accent} !important; }
.mdl-radio__focus-circle { background: ${accent} !important; }
.listItemIcon:not(.listItemIcon-transparent) { background-color: ${accent} !important; color: ${accentText} !important; }

/* Newer (MUI) layout: selected nav tabs, their underline, selected icons and menu rows use the accent
   instead of MUI's built-in blue. */
.MuiTab-root.Mui-selected, .Mui-selected .MuiSvgIcon-root, .Mui-selected .MuiListItemIcon-root,
.MuiSvgIcon-colorPrimary, .MuiButton-textPrimary, .MuiIconButton-colorPrimary { color: ${accent} !important; }
.MuiTabs-indicator, .MuiButton-containedPrimary { background-color: ${accent} !important; }
.MuiButton-containedPrimary { color: ${accentText} !important; }
.MuiListItemButton-root.Mui-selected, .MuiMenuItem-root.Mui-selected { background-color: ${t.a16} !important; }
/* Toggle buttons, e.g. the selected letter in the A–Z picker. */
.MuiToggleButton-root.Mui-selected { color: ${accent} !important; background-color: ${t.a20} !important; }
/* Classic layout: selected header tab gets an accent underline too. */
.headerTabs .emby-tab-button-active { box-shadow: inset 0 -2px 0 ${accent}; }
/* The Theme Editor entry's brush icon. */
[data-tb-entry] svg { color: ${accent} !important; }

.cardScalable, .cardImageContainer, .cardContent, .cardOverlayContainer, .visualCardBox,
.button-submit, .raised, .emby-input, .emby-select-withcolor, .emby-textarea, .dialog, .actionSheet { border-radius: ${r}em !important; }
/* Clip every layer of the card (image, overlay, hover ring) to one identical rounded shape. */
.cardScalable { overflow: hidden; }
/* TVs (and phones) keep a 0.5em border around the poster and colour it for focus, which is a heavy outline on a big screen:
   colour 0.2em of it and leave the rest as a gap. Its outer radius needs that much more than the image's. */
.card.show-focus:not(.show-animation) .cardBox:not(.visualCardBox) .cardScalable { border-width: 0.2em !important; margin: 0.3em !important; }
.card.show-focus:not(.show-animation) .cardBox.visualCardBox { border-width: 0.2em !important; }
.card.show-focus:not(.show-animation):not(.personCard) .cardBox:not(.visualCardBox) .cardScalable, .card.show-focus:not(.show-animation):not(.personCard) .cardBox.visualCardBox { border-radius: ${(Number(r) + 0.2).toFixed(2)}em !important; }
.cardBox { margin: ${v.GridSpacing}em !important; transition: transform 0.2s ease, box-shadow 0.2s ease; }
/* In rows and grids the web client puts the whole gap on one side so the first poster lines up with the row
   title; the same margin on both sides pushed every row in by one margin. */
[dir="ltr"] .itemsContainer > .card > .cardBox { margin-left: 0 !important; margin-right: ${(Number(v.GridSpacing) * 2).toFixed(2)}em !important; }
[dir="rtl"] .itemsContainer > .card > .cardBox { margin-right: 0 !important; margin-left: ${(Number(v.GridSpacing) * 2).toFixed(2)}em !important; }
/* The detail page poster is a card too; the spacing above pushed it out of line with the page (it has no margin). */
.detailImageContainer .card .cardBox { margin: 0 !important; }

/* The version-count and downloaded badges are the same hard-coded blue. */
.countIndicator, .playedIndicator, .mediaSourceIndicator, .fullSyncIndicator { background: ${watched} !important; }
.countIndicator, .playedIndicator, .mediaSourceIndicator, .fullSyncIndicator, .countIndicator *, .playedIndicator *, .fullSyncIndicator * { color: ${badgeText} !important; }
.itemProgressBar { height: ${v.ProgressBarHeight}em !important; border-radius: ${v.ProgressTrackerRadius}em !important; }
.itemProgressBarForeground { background-color: ${tracker} !important; border-radius: ${v.ProgressTrackerRadius}em !important; }
/* Newer clients: MUI LinearProgress, which sets its own bar colour inline via a generated class. */
.itemLinearProgress { height: ${v.ProgressBarHeight}em !important; border-radius: ${v.ProgressTrackerRadius}em !important; }
.itemLinearProgress .MuiLinearProgress-bar { background-color: ${tracker} !important; border-radius: ${v.ProgressTrackerRadius}em !important; }
`;

    // TV posters sit in a 0.2em see-through focus frame; a matching negative spread keeps the shadow (and the
    // hover glow below) on the image instead of floating 0.2em out around the empty frame.
    const tvFramed = '.card.show-focus:not(.show-animation) .cardBox:not(.visualCardBox) .cardScalable';
    // The web client clips each card to its own box (contain: paint). In rows and grids the poster starts at the
    // card's left edge (see the spacing rule above), so the shadow, hover glow and zoom were cut off on the left.
    if (v.EnableCardShadow || v.EnableHoverZoom || v.EnableHoverGlow) css += `.card:not(.show-animation) { contain: layout style !important; }\n`;
    if (v.EnableCardShadow) css += `.cardScalable { box-shadow: 0 6px 16px rgba(0,0,0,0.55); }\n${tvFramed} { box-shadow: 0 6px 16px -0.2em rgba(0,0,0,0.55); }\n`;
    // Lift the hovered card above its neighbours, otherwise the next card paints over its zoom/glow edges.
    if (v.EnableHoverZoom || v.EnableHoverGlow) {
        css += `@media (hover: hover) and (pointer: fine) { .card:hover .cardBox { position: relative; z-index: 5; } }\n`;
        // Horizontal rows scroll inside a container that clips anything outside it, which cut off
        // the top edge of zoomed large tiles. Give each row a little room above and below, only where the
        // zoom can happen: on phones and TVs nothing zooms, so it just pushed the rows apart.
        css += `@media (hover: hover) and (pointer: fine) { .emby-scroller .scrollSlider { padding-top: 0.8em !important; padding-bottom: 0.8em !important; } }\n`;
    }
    // The poster on an item's detail page is a card too, but it shouldn't zoom.
    if (v.EnableHoverZoom) css += `@media (hover: hover) and (pointer: fine) { .card:hover .cardBox { transform: scale(1.05); } }\n`;
    // Wide tiles (Continue Watching, episodes, libraries) can have their own radius, hover ring included.
    if (v.SeparateWideRadius) {
        // Written out in full rather than with :is(), which TVs older than Chrome 88 don't understand.
        const sels = [];
        ['.backdropCard', '.overflowBackdropCard', '.smallBackdropCard'].forEach(w =>
            ['.cardScalable', '.cardImageContainer', '.cardContent', '.cardOverlayContainer', '.visualCardBox', '.cardScalable::after', '.cardScalable::before'].forEach(p => sels.push(`${w} ${p}`)));
        css += `${sels.join(', ')} { border-radius: ${v.WideTileRadius}em !important; }\n`;
        const tvWide = ['.backdropCard', '.overflowBackdropCard', '.smallBackdropCard'].map(w => `.card${w}.show-focus:not(.show-animation) .cardBox:not(.visualCardBox) .cardScalable, .card${w}.show-focus:not(.show-animation) .cardBox.visualCardBox`);
        css += `${tvWide.join(', ')} { border-radius: ${(Number(v.WideTileRadius) + 0.2).toFixed(2)}em !important; }\n`;
    }
    // A thin border drawn inside the image edge (::before; ::after is the hover ring).
    if (Number(v.CardBorderWidth) > 0) css += `.cardScalable::before { content: ''; position: absolute; top: 0; right: 0; bottom: 0; left: 0; border: ${v.CardBorderWidth}px solid ${rgba(v.CardBorderColor, v.CardBorderOpacity)}; border-radius: ${r}em; pointer-events: none; z-index: 2; }\n`;
    // Played items (they show the tick badge) get darker so unwatched ones stand out.
    // TVs older than Chrome 105 have no :has(), so there the tick badge casts a shadow over the whole poster instead
    // (.cardScalable clips it to the poster, inside the TV focus frame). Same darkness as the filter.
    if (Number(v.WatchedDim) > 0) css += `html:not(.layout-tv):not(.tb-tv) .card:has(.playedIndicator) :is(.cardImageContainer, .cardImage) { filter: brightness(${(1 - Number(v.WatchedDim)).toFixed(2)}); }
.layout-tv .cardIndicators .playedIndicator, .tb-tv .cardIndicators .playedIndicator { box-shadow: 0 0 0 100em rgba(0,0,0,${Number(v.WatchedDim).toFixed(2)}) !important; }\n`;
    // The border is drawn *inside* the poster edge (an overlay on top of the image), so neither
    // neighbouring cards nor the row's scroll container can clip its left/right sides.
    if (v.EnableHoverGlow) css += `@media (hover: hover) and (pointer: fine) {
.card:hover .cardScalable { box-shadow: 0 0 ${v.GlowSize}px ${glow}; }
.card.show-focus:not(.show-animation):hover .cardBox:not(.visualCardBox) .cardScalable { box-shadow: 0 0 ${v.GlowSize}px -0.2em ${glow}; }
.card:hover .cardScalable::after { content: ''; position: absolute; top: 0; right: 0; bottom: 0; left: 0; border: 3px solid ${glow}; border-radius: ${r}em; pointer-events: none; z-index: 3; }
}\n`;
    // TVs have no hover: show the glow ring on the remote-focused card instead.
    if (v.EnableHoverGlow) css += `.layout-tv .card:focus .cardScalable::after { content: ''; position: absolute; top: 0; right: 0; bottom: 0; left: 0; border: 3px solid ${glow}; border-radius: ${r}em; pointer-events: none; z-index: 3; }\n`;
    if (v.EnableHoverGlow && !v.LinkGlowToAccent) css += `html .card:focus .cardBox.visualCardBox, html .card:focus .cardBox:not(.visualCardBox) .cardScalable { border-color: ${glow} !important; }\n`;
    // Cast / people cards: the border and ring copy the photo's own shape (square normally, a circle in themes
    // that round cast photos). TV focus sizing never applies to these cards, so inheriting is exact.
    css += `.personCard .cardScalable::before, .personCard .cardScalable::after { border-radius: inherit !important; }\n`;
    // The poster on an item's detail page is a card too: no zoom, glow or ring there.
    if (v.EnableHoverZoom || v.EnableHoverGlow) css += `.detailImageContainer .card:hover .cardBox, .detailImageContainer .card:focus .cardBox { transform: none !important; z-index: auto !important; }
.detailImageContainer .card:hover .cardScalable, .detailImageContainer .card:focus .cardScalable { box-shadow: none !important; }
.detailImageContainer .card .cardScalable::after { content: none !important; }\n`;
    // Ordinary posters have their title lines straight in the card box; only some cards wrap them in a .cardFooter.
    // The .visualCardBox-cardFooter ones are user, server and library tiles, which are unusable without their names.
    if (v.HideCardTitles) css += `.cardFooter:not(.visualCardBox-cardFooter), .card:not(.imageEditorCard) .cardBox > .cardText { display: none !important; }\n`;
    if (v.HideCardOverlayButtons) css += `.cardOverlayButton { display: none !important; }\n`;

    // Card buttons: hover overlay (play, played, favourite, ⋮) and the ⋮ under cards.
    // Newer web clients render these as MUI icons: the "active" state is MUI's colorError class,
    // told apart by each icon's data-testid. Older clients use the material-icons font classes.
    css += `.cardOverlayButton, .cardOverlayButton .material-icons, .cardOverlayButtonIcon, .btnCardOptions, .btnCardOptions .material-icons,
.cardOverlayButton .MuiSvgIcon-root:not(.MuiSvgIcon-colorError), .btnCardOptions .MuiSvgIcon-root { color: ${v.CardButtonColor} !important; }\n`;
    // The "on" icons need to out-rank the icon colour rule above (.cardOverlayButton .material-icons), or they stay white.
    css += `.playstatebutton-icon-played, .cardOverlayButton .material-icons.playstatebutton-icon-played, [data-testid="CheckIcon"].MuiSvgIcon-colorError { color: ${playedTick} !important; }\n`;
    css += `.ratingbutton-icon-withrating, .cardOverlayButton .material-icons.ratingbutton-icon-withrating, [data-testid="FavoriteIcon"].MuiSvgIcon-colorError { color: ${v.CardButtonFavoriteColor} !important; }\n`;
    if (v.CardButtonGlow) css += `.cardOverlayButton .material-icons, .cardOverlayButtonIcon, .btnCardOptions .material-icons, .cardOverlayButton .MuiSvgIcon-root, .btnCardOptions .MuiSvgIcon-root { filter: drop-shadow(0 0 3px currentColor) drop-shadow(0 0 6px currentColor); }\n`;
    if (Number(v.CardButtonBgOpacity) > 0) css += `.cardOverlayButton { background: rgba(0,0,0,${v.CardButtonBgOpacity}) !important; border-radius: 50% !important; }\n`;

    // Only touch the backdrop overlay when the admin moved the slider off Jellyfin's own default.
    if (Math.abs(Number(v.BackdropDim) - 0.86) > 0.001) css += `.backgroundContainer.withBackdrop { background-color: rgba(0,0,0,${v.BackdropDim}) !important; }\n`;
    if (Number(v.BackdropBlur) > 0) css += `.backdropContainer { filter: blur(${v.BackdropBlur}px); transform: scale(1.05); }\n`;
    if (Number(v.BannerBlur) > 0 || Number(v.BannerDim) > 0) {
        const banner = `filter: blur(${v.BannerBlur}px) brightness(${(1 - Number(v.BannerDim)).toFixed(2)}) !important;`;
        // Phones and older clients paint the banner itself; newer desktop clients show the backdrop layer through it.
        css += `.itemBackdrop { ${banner} }\n.layout-desktop body:has(.itemDetailPage.noBackdropTransparency:not(.hide)) .backdropContainer { ${banner} }\n`;
    }

    if (v.CustomFontFamily) css += `body, h1, h2, h3, h4, h5, h6, button, input, .textActionButton { font-family: '${cssStr(v.CustomFontFamily)}', sans-serif !important; }\n`;
    // Scale each layout's own base size (desktop 93%, TV 125% for the 20px TV minimum, phone 90%).
    if (Number(v.TextScale) !== 100) {
        const ts = (base) => (base * Number(v.TextScale) / 100).toFixed(2);
        css += `html { font-size: ${ts(93)}% !important; }\nhtml.layout-tv { font-size: ${ts(125)}% !important; }\nhtml.layout-mobile { font-size: ${ts(90)}% !important; }\n`;
        // TV apps in the desktop layout: Jellyfin sizes text by the screen there (20px, or 27px at 1080p).
        const tvText = (px) => `html.tb-tv.layout-desktop { font-size: ${(px * Number(v.TextScale) / 100).toFixed(2)}px !important; }`;
        css += `@media (min-height: 720px) { ${tvText(20)} }\n@media (min-height: 1000px) { ${tvText(27)} }\n`;
    }
    if (v.EnableSlimScrollbars) css += `@media (pointer: fine) { ::-webkit-scrollbar { width: 8px; height: 8px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: ${accent}; border-radius: 8px; } }\n`;

    // Newer (MUI) header: swap the logo image itself.
    if (v.HeaderLogoUrl) css += `.MuiAppBar-root img[src*="banner"], .MuiAppBar-root img[src*="icon-transparent"] { content: url('${cssStr(v.HeaderLogoUrl)}') !important; height: ${v.HeaderLogoHeight}em !important; width: auto !important; }\n`;
    // Classic header: the logo is a background image on the page title.
    if (v.HeaderLogoUrl) css += `.pageTitleWithDefaultLogo { background-image: url('${cssStr(v.HeaderLogoUrl)}') !important; background-size: contain !important; background-repeat: no-repeat !important; background-position: left center !important; color: transparent !important; height: ${v.HeaderLogoHeight}em !important; min-width: 12em !important; }\n`;
    // Login page. With blur, the image goes on a fixed layer behind the form so only the image is blurred.
    const cssText = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ');
    if (v.LoginBackgroundUrl && Number(v.LoginBackgroundBlur) > 0) {
        css += `#loginPage { background: transparent !important; }
#loginPage::before { content: ''; position: fixed; top: -30px; right: -30px; bottom: -30px; left: -30px; z-index: -1; background: url('${cssStr(v.LoginBackgroundUrl)}') center / cover no-repeat; filter: blur(${v.LoginBackgroundBlur}px); }\n`;
    } else if (v.LoginBackgroundUrl) {
        css += `#loginPage { background: url('${cssStr(v.LoginBackgroundUrl)}') center / cover no-repeat !important; }\n`;
    }
    if (v.LoginLogoUrl) css += `#loginPage .padded-bottom-page::before { content: ''; display: block; height: 5em; margin: 1.5em auto 1em auto; background: url('${cssStr(v.LoginLogoUrl)}') center / contain no-repeat; }\n`;
    if (v.LoginWelcomeText) css += `#loginPage .manualLoginForm::before, #loginPage .visualLoginForm::before { content: "${cssText(v.LoginWelcomeText)}"; display: block; text-align: center; font-size: 1.3em; margin-bottom: 1em; }\n`;
    if (v.HideForgotPassword) css += `#loginPage .btnForgotPassword { display: none !important; }\n`;

    // Detail page. Sections are hidden by their wrapper so the heading goes with the content.
    const hide = (on, sel) => { if (on) css += `${sel} { display: none !important; }\n`; };
    if (Number(v.DetailTitleScale) !== 100) css += `.itemDetailPage .nameContainer { font-size: ${Number(v.DetailTitleScale)}% !important; }\n`;
    // The title ribbon is Jellyfin's "paper" colour at 80%; TV layout has no ribbon background, so leave it alone.
    if (Math.abs(Number(v.RibbonOpacity) - 0.8) > 0.001) css += `html:not(.layout-tv) .itemDetailPage .detailRibbon { background: ${rgba(surface, v.RibbonOpacity)} !important; }\n`;
    hide(v.HideDetailPoster, '.itemDetailPage .detailImageContainer');
    hide(v.HideDetailLogo, '.itemDetailPage .detailLogo');
    hide(v.HideDetailMiscInfo, '.itemDetailPage .itemMiscInfo-secondary');
    hide(v.HideGenres, '.itemDetailPage .itemGenres');
    hide(v.HideTagline, '.itemDetailPage .tagline');
    hide(v.HideDetailsGroup, '.itemDetailPage .itemDetailsGroup');
    hide(v.HideTags, '.itemDetailPage .itemTags');
    hide(v.HideExternalLinks, '.itemDetailPage .itemExternalLinks');
    hide(v.HideTrackSelects, '.itemDetailPage .trackSelections');
    // Played tick and favourite heart keep their own "on" colours so their state stays readable.
    // With the solid Play button on, Play/Resume are left out here so their contrasting icon and
    // solid background aren't overridden by these (more specific) rules.
    // The web client widens the buttons' side padding with the screen (0.7em, up to 0.85em on desktop), so a round
    // button came out oval, a different oval on every device. Equal padding makes every button the same circle;
    // the margin keeps the old space between icons.
    css += `.itemDetailPage .mainDetailButtons .detailButton { padding: 0.7em !important; margin: 0 0.15em !important; border-radius: 50% !important; }\n`;
    // With a name on it, only Play / Resume is solid; "play from the beginning" stays a round icon next to it.
    const wide = v.FilledPlayButton && v.PlayButtonShape !== 'round';
    const plain = !v.FilledPlayButton ? '.detailButton' : wide ? '.detailButton:not(.btnPlay)' : '.detailButton:not(.btnPlay):not(.btnReplay)';
    if (v.AccentDetailButtons) css += `.itemDetailPage .mainDetailButtons ${plain} .material-icons:not(.playstatebutton-icon-played):not(.ratingbutton-icon-withrating) { color: ${accent} !important; }
.itemDetailPage .mainDetailButtons ${plain}:hover, .itemDetailPage .mainDetailButtons ${plain}:focus { background-color: ${t.a18} !important; }
/* TV remote focus stays solid (as without this option), or the focused button is hard to spot from the sofa. */
.itemDetailPage .mainDetailButtons ${plain}.show-focus:focus { background-color: ${accent} !important; }
.itemDetailPage .mainDetailButtons ${plain}.show-focus:focus .material-icons:not(.playstatebutton-icon-played):not(.ratingbutton-icon-withrating) { color: ${accentText} !important; }\n`;
    if (v.FilledPlayButton) {
        const own = !v.LinkPlayToAccent, c = v.PlayButtonColor;
        const fill = own ? c : accent, text = own ? contrastText(c) : accentText, tint = own ? rgba(c, 0.15) : t.a15, line = own ? readableOn(c, bg) : t.onPage;
        const on = (state, inner) => (wide ? ['.btnPlay'] : ['.btnPlay', '.btnReplay']).map(b => `.itemDetailPage .mainDetailButtons ${b}${state}${inner || ''}`).join(', ');
        css += `${on('')} { background-color: ${fill} !important; border-radius: 50% !important; }
${on('', ' .material-icons')} { color: ${text} !important; }
/* TV (show-focus): a solid fill is how the TV marks the focused button, so an always-solid Play looked focused while
   another button was. Unfocused it's an outline on a light tint; focused it fills like every other button. */
${on('.show-focus:not(:focus)')} { background-color: ${tint} !important; box-shadow: inset 0 0 0 0.12em ${line} !important; }
${on('.show-focus:not(:focus)', ' .material-icons')} { color: ${line} !important; }
${on('.show-focus:focus')} { background-color: ${fill} !important; box-shadow: none !important; }
${on('.show-focus:focus', ' .material-icons')} { color: ${text} !important; }\n`;
        // The button's name comes from its tooltip, so it is in the user's language and says Resume when it resumes.
        if (wide) css += `${on('')} { flex-direction: row !important; padding: 0.55em 1.6em 0.55em 1.2em !important; margin-right: 0.5em !important; border-radius: ${v.PlayButtonShape === 'pill' ? '10em' : '0.3em'} !important; color: ${text} !important; }
${on('', '::after')} { content: attr(title); margin-left: 0.35em; font-size: 1.1em; font-weight: 700; white-space: nowrap; }
${on('.show-focus:not(:focus)')} { color: ${line} !important; }
${on('.show-focus:focus')} { color: ${text} !important; }
html:not(.layout-tv) ${on(':hover')} { opacity: 0.85; }
/* Phones: its own full-width line, like the services' phone apps; next to six round buttons it ran off the screen. */
.layout-mobile .itemDetailPage .mainDetailButtons { flex-wrap: wrap; justify-content: center; }
.layout-mobile ${on('')} { width: 100%; justify-content: center; margin: 0 0 0.7em !important; padding: 0.7em 1em !important; }
html:not(.layout-tv) .itemDetailPage .mainDetailButtons .detailButton:not(.btnPlay) { background-color: ${rgba(contrastText(bg), 0.14)}; margin: 0 0.25em !important; }
.layout-tv .itemDetailPage .mainDetailButtons .detailButton:not(.btnPlay):not(:focus) { background-color: ${rgba(contrastText(bg), 0.14)}; }\n`;
    }
    hide(v.HideTrailerBtn, '.itemDetailPage .btnPlayTrailer');
    hide(v.HideDownloadBtn, '.itemDetailPage .btnDownload');
    hide(v.HideInstantMixBtn, '.itemDetailPage .btnInstantMix');
    hide(v.HideSplitBtn, '.itemDetailPage .btnSplitVersions');
    hide(v.HidePlayedBtn, '.itemDetailPage .btnPlaystate');
    hide(v.HideMoreBtn, '.itemDetailPage .btnMoreCommands');
    hide(v.HideCastCrew, '#castCollapsible, #guestCastCollapsible');
    hide(v.HideNextUp, '.itemDetailPage .nextUpSection');
    hide(v.HideMoreFrom, '.itemDetailPage .moreFromSeasonSection, .itemDetailPage .moreFromArtistSection');
    hide(v.HideSpecials, '#specialsCollapsible');
    hide(v.HideScenes, '#scenesCollapsible');
    hide(v.HideSimilar, '#similarCollapsible');
    hide(v.HideCollections, '#collectionsCollapsible, #musicVideosCollapsible, #additionalPartsCollapsible');
    if (v.HideLikeDislike) css += `.btnUserRating { display: none !important; }\n`;
    // Classic layout uses class names; the newer layout renders MUI icon buttons, matched by their icon.
    // Newer layout: Play All and Shuffle are MUI buttons in one ButtonGroup, identified by their icons.
    // (Matched by icon rather than the title attribute, which is translated.)
    // Classic selectors get their own rule: TVs without :has() drop any rule that contains it.
    hide(v.HidePlayAll, '.btnPlayAll');
    hide(v.HidePlayAll, '.MuiButtonGroup-root > button:has([data-testid="PlayArrowIcon"])');
    hide(v.HideShuffle, '.btnShuffle');
    hide(v.HideShuffle, '.MuiButtonGroup-root > button:has([data-testid="ShuffleIcon"])');
    // With both hidden, drop the empty group so it doesn't leave a gap.
    if (v.HidePlayAll && v.HideShuffle) css += `.MuiButtonGroup-root:has([data-testid="PlayArrowIcon"]):has([data-testid="ShuffleIcon"]) { display: none !important; }\n`;
    // With one hidden, the remaining button keeps fully rounded corners.
    if (v.HidePlayAll !== v.HideShuffle) css += `.MuiButtonGroup-root:has([data-testid="ShuffleIcon"]) > button { border-radius: ${r}em !important; }\n`;
    // The library grid reserves space on the right for the picker; give it back when hidden.
    // Classic layout: .alphaPicker. Newer (MUI) layout: a toggle-button column in .alphaPicker-fixed-right.
    if (v.HideAlphaPicker) css += `.alphaPicker, .alphaPicker-fixed-right { display: none !important; }\n.padded-right-withalphapicker { padding-right: 3.3% !important; }\n`;
    // A picked letter stays as a saved filter, so with the picker hidden a library showed only that letter's titles
    // with no way to see why or undo it. Bring the picker back while a letter is picked (clicking it again clears it).
    // Own rules: TVs without :has() drop them and keep the picker hidden, as before.
    if (v.HideAlphaPicker) css += `.alphaPicker-fixed-right:has(.MuiToggleButton-root.Mui-selected) { display: block !important; }
.alphaPicker:has(.alphaPickerButton-selected) { display: flex !important; }\n`;
    if (v.HideRatings) css += `.starRatingContainer, .mediaInfoCriticRating { display: none !important; }\n`;
    // Player timeline, volume and other sliders (emby-slider renders as .mdl-slider). Thumb pseudo-elements
    // get their own rules: one unknown vendor pseudo in a selector list would drop the whole rule.
    if (v.AccentPlayer) {
        css += `.mdl-slider, .MuiSlider-root { color: ${accent} !important; }
.mdl-slider-background-lower, .sliderMarker.watched { background-color: ${accent} !important; }
.mdl-slider::-webkit-slider-thumb { background: ${accent} !important; }
.mdl-slider::-moz-range-thumb { background: ${accent} !important; }
.buttonMute, .buttonMute .material-icons, .osdControls .buttonMute:hover .material-icons { color: ${accent} !important; }
.iconOsdProgressInner { background: ${accent} !important; }\n`;
    }
    // Player buttons (pause, rewind, skip…) and the "Skip intro/credits" button.
    if (v.AccentPlayerButtons) {
        css += `${['.btnPause', '.btnRewind', '.btnFastForward', '.btnPreviousTrack', '.btnNextTrack', '.btnPreviousChapter', '.btnNextChapter'].map(b => `.osdControls ${b} .material-icons`).join(', ')} { color: ${accent} !important; }
.skip-button { background-color: ${accent} !important; color: ${accentText} !important; }\n`;
    }
    // Subtitles: rendered text (.videoSubtitlesInner) and native text tracks (::cue). The style presets
    // override each user's own subtitle appearance settings; "default" leaves them alone.
    const outline = 'text-shadow: 0 0 3px #000, 0 0 2px #000, 1px 1px 2px #000 !important;';
    const subStyles = {
        outline: `color: #ffffff !important; background: transparent !important; ${outline}`,
        yellow: `color: #ffd400 !important; background: transparent !important; ${outline}`,
        boxed: 'color: #ffffff !important; background: rgba(0,0,0,0.75) !important; text-shadow: none !important; padding: 0.1em 0.4em !important; border-radius: 0.2em !important;',
        bold: `color: #ffffff !important; font-weight: 700 !important; background: transparent !important; ${outline}`
    };
    if (subStyles[v.SubtitleStyle]) css += `.videoSubtitlesInner { ${subStyles[v.SubtitleStyle]} }\nvideo::cue { ${subStyles[v.SubtitleStyle].replace(/padding[^;]*;|border-radius[^;]*;/g, '')} }\n`;
    if (Number(v.SubtitleScale) !== 100) css += `.videoSubtitlesInner { zoom: ${Number(v.SubtitleScale) / 100}; }\nvideo::cue { font-size: ${Number(v.SubtitleScale)}% !important; }\n`;

    // Header icons. Classic header uses class names; the newer MUI toolbar is matched by icon.
    // Separate rules so TVs without :has() still hide the classic ones.
    hide(v.HideHeaderSearch, '.headerSearchButton');
    hide(v.HideHeaderSearch, '.MuiAppBar-root .MuiIconButton-root:has([data-testid="SearchIcon"])');
    hide(v.HideHeaderCast, '.headerCastButton');
    hide(v.HideHeaderCast, '.MuiAppBar-root .MuiIconButton-root:has([data-testid="CastIcon"]), .MuiAppBar-root .MuiIconButton-root:has([data-testid="CastConnectedIcon"])');
    hide(v.HideHeaderSyncPlay, '.headerSyncButton');
    hide(v.HideHeaderSyncPlay, '.MuiAppBar-root .MuiIconButton-root:has([data-testid="GroupsIcon"])');
    // Hidden "Hide" traps: the button is the only way out of a SyncPlay group, so it comes back while you're in one
    // (the newer client marks that with a primary-coloured badge dot). The cast button needs nothing: once connected
    // it becomes a different, labelled button that the rule above doesn't match.
    if (v.HideHeaderSyncPlay) css += `.MuiAppBar-root .MuiIconButton-root:has([data-testid="GroupsIcon"]):has(.MuiBadge-colorPrimary:not(.MuiBadge-invisible)) { display: inline-flex !important; }\n`;
    // Transparent until scrolled: editor.js sets html.tb-scrolled. TV layout is left alone (no mouse,
    // and TV apps don't run editor.js, so it would never turn solid). Only while editor.js runs (html.tb-js):
    // the theme also arrives through Custom CSS, and without the script the bar stayed clear on every scroll.
    if (v.HeaderTransparentTop) css += `html.tb-js:not(.tb-scrolled):not(.layout-tv) .skinHeader, html.tb-js:not(.tb-scrolled):not(.layout-tv) .MuiAppBar-root { background-color: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; box-shadow: none !important; }
.skinHeader, .MuiAppBar-root { transition: background-color 0.25s ease, backdrop-filter 0.25s ease; }\n`;

    // Home screen rows. Rows are only numbered (section0, section1…), so the library row is found by content.
    if (Number(v.HomeTitleScale) !== 100) css += `.homeSectionsContainer .sectionTitleContainer, .homeSectionsContainer .verticalSection > .sectionTitle { zoom: ${Number(v.HomeTitleScale) / 100}; }\n`;
    if (Number(v.HomeRowSpacing) > 0) css += `.homeSectionsContainer > .verticalSection { margin-bottom: ${v.HomeRowSpacing}em !important; }\n`;
    hide(v.HideMyMediaTitles, ['CollectionFolder', 'UserView'].map(t => `.homeSectionsContainer .card[data-type="${t}"] .cardText, .homeSectionsContainer .card[data-type="${t}"] .cardFooter`).join(', '));
    hide(v.HideMyMediaRow, '.homeSectionsContainer .verticalSection:has(.homeLibraryButton), .homeSectionsContainer .verticalSection:has(.card[data-type="CollectionFolder"])');
    hide(v.HideRowSeeAll, '.sectionTitleTextButton .material-icons.chevron_right');

    // Age / parental rating badge (same class in the classic and React media info rows).
    if (v.HideAgeRating) css += `.mediaInfoOfficialRating { display: none !important; }\n`;
    // Jellyfin Enhanced's language tags (flags on posters).
    if (v.HideLanguageFlags) css += `.language-overlay-container, .language-flag { display: none !important; }\n`;
    // Jellyfin Enhanced's audio-language row in the details page info line.
    hide(v.HideAudioLanguages, '.mediaInfoItem-audioLanguage');

    // Profile icon: only the default letter/person avatar, not a user picture.
    if (v.AccentProfileIcon) css += `.MuiAppBar-root .MuiAvatar-colorDefault { background-color: ${accent} !important; color: ${accentText} !important; }
/* Classic header (TV apps): .headerUserButtonRound means the user has a picture; without one it's a person icon. */
.skinHeader .headerUserButton:not(.headerUserButtonRound) { background-color: ${accent} !important; color: ${accentText} !important; border-radius: 999px !important; }
/* Remote focus colours icon buttons accent, which hid the icon on its accent circle: invert it instead. */
.skinHeader .headerUserButton.show-focus:not(.headerUserButtonRound):focus { background-color: ${t.invert} !important; color: ${accent} !important; }\n`;
    // Loading spinner: classic (mdl-spinner layers) and newer (MUI CircularProgress).
    if (v.AccentSpinner) css += `.mdl-spinner__layer, .progressring-spiner { border-color: ${accent} !important; }\n.MuiCircularProgress-root { color: ${accent} !important; }\n`;

    // Whole-app background: glow, image and gradient (see backgroundLayers).
    // Pages showing their own backdrop (.withBackdrop) keep it.
    const layers = backgroundLayers(v, t.a22);
    if (layers.length) css += `html { background: ${layers.join(', ')}, ${bg} !important; background-attachment: fixed !important; }\n`;
    // Below its banner, the web client paints a details page in its own dark grey (when Backdrops are off).
    css += `.noBackdropTransparency .detailPageWrapperContainer { background: ${layers.concat(bg).join(', ')} !important; background-attachment: fixed !important; }\n`;
    css += styleCss(v, bg);
    // TV apps may unpin page backgrounds to scroll faster, and then a screen-high gradient repeats down the
    // page. A layer of its own stays put, and costs nothing to scroll over.
    if (layers.length) css += `html.tb-tv, html.layout-tv { background: ${bg} !important; }
html.tb-tv::before, html.layout-tv::before { content: ''; position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: -1; pointer-events: none; background: ${layers.join(', ')}; will-change: transform; }\n`;
    // TV layout: just the page colour (a large fixed image is also heavy for TV hardware).
    if (layers.length && v.TvPlainBackground) css += `html.layout-tv::before { content: none !important; }\n`;

    // Frosted glass: see-through menus/dialogs that blur what's behind them (the top bar has its own settings).
    if (v.GlassMenus) css += `.mainDrawer, .dialog, .actionSheet, .MuiPaper-root:not(.MuiAppBar-root), .appfooter, .toast { background-color: ${rgba(surface, v.GlassOpacity)} !important; backdrop-filter: blur(16px) saturate(1.2) !important; -webkit-backdrop-filter: blur(16px) saturate(1.2) !important; }
/* Dialog headers and footers show the dialog's own glass instead of a solid bar on top of it. */
html .dialog .formDialogHeader:not(.formDialogHeader-clear), html .dialog .formDialogFooter:not(.formDialogFooter-clear) { background-color: transparent !important; }
/* TVs: blurring the page behind every menu is slow on TV graphics, and see-through without the blur is hard to read
   from the sofa, so menus stay nearly solid there. */
html.layout-tv .mainDrawer, html.layout-tv .dialog, html.layout-tv .actionSheet, html.layout-tv .appfooter, html.layout-tv .toast { background-color: ${rgba(surface, Math.max(Number(v.GlassOpacity), 0.95))} !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }\n`;

    // Card titles.
    if (v.CardTitleLines === '2') css += `.cardText-first { white-space: normal !important; display: -webkit-box !important; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden !important; }\n`;
    if (v.CardTitleAlign === 'left') css += `.cardFooter, .cardText { text-align: left !important; }\n`;
    if (v.CardTitleBold) css += `.cardText-first { font-weight: 600 !important; }\n`;

    // Episode lists (season pages): descriptions and thumbnail size.
    hide(v.HideEpisodeOverview, '.listItem-overview, .listItem-bottomoverview');
    if (Number(v.EpisodeThumbScale) !== 100) css += `.listItemImage.listItemImage-large { zoom: ${Number(v.EpisodeThumbScale) / 100}; }\n`;

    // Night mode: editor.js adds html.tb-night during the configured hours (browsers only; TV apps
    // don't run it). The dimming layer ignores clicks.
    if (v.NightMode) {
        if (Number(v.NightDim) > 0) css += `html.tb-night::after { content: ''; position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: rgba(0,0,0,${v.NightDim}); pointer-events: none; z-index: 2147483000; }\n`;
        if (v.NightOled) css += `html.tb-night { background-color: #000000 !important; }\nhtml.tb-night :is(.mainDrawer, .dialog, .actionSheet, .MuiPaper-root:not(.MuiAppBar-root), .appfooter, .toast, .formDialogHeader:not(.formDialogHeader-clear), .formDialogFooter:not(.formDialogFooter-clear), .paperList, .collapseContent) { background-color: #000000 !important; }\n`;
    }

    css += layoutCss(v);

    // Featured banners at the top of Home: the Editor's Choice plugin and Seasonal Picks Banner (its successor).
    // They build their banner from Jellyfin classes (.cardScalable, .starRatingContainer, .sectionTitle-cards),
    // so undo our card, rating, row and font rules there and keep their own look. Only their buttons
    // (.button-submit) follow the theme. Written out per banner (no :is()) so old TV browsers keep them.
    [
        { ec: '.editorsChoiceContainer', rating: '.editorsChoiceItemRating', ratingDisplay: 'block' },
        { ec: '.seasonalPicksBannerContainer', rating: '.seasonalPicksBannerItemRating', ratingDisplay: 'inline-flex' }
    ].forEach(({ ec, rating, ratingDisplay }) => {
        css += `${ec} .splide.cardScalable { border-radius: 0 !important; overflow: visible !important; box-shadow: none !important; contain: layout style !important; }
${ec} .splide.cardScalable::before, ${ec} .splide.cardScalable::after { content: none !important; }
${ec} ${rating} { display: ${ratingDisplay} !important; }
.homeSectionsContainer > .verticalSection${ec} { margin-bottom: 1.8em !important; }
.homeSectionsContainer ${ec} .sectionTitle-cards { zoom: 1 !important; text-align: start !important; margin-left: 0 !important; }\n`;
        if (v.CustomFontFamily) css += `${ec}, ${ec} h1, ${ec} h2, ${ec} h3, ${ec} h4, ${ec} h5, ${ec} h6, ${ec} .textActionButton { font-family: "Noto Sans", sans-serif !important; }\n`;
    });

    return css;
}

// A brand colour for the accent and everything that would otherwise stay Jellyfin blue.
function brand(accent, extra) {
    return Object.assign({ AccentColor: accent, ProgressTrackerColor: accent, CardButtonPlayedColor: accent }, extra);
}

// What the streaming services share: a hero banner without a poster, a solid Play button in their own colour (not the brand
// colour), text-only page names, bright titles and quiet links.
function service(play, extra) {
    return Object.assign({
        BannerStyle: 'hero', HideDetailPoster: true, RibbonOpacity: '0', FilledPlayButton: true, LinkPlayToAccent: false, PlayButtonColor: play,
        AccentDetailButtons: false, AccentProfileIcon: false, HideNavIcons: true, BrightTitles: true, PlainLinks: true,
        DescriptionFirst: true, HideTagline: true, HideTags: true, HideExternalLinks: true,
        KeepEpisodeNames: true, HideUnwatchedCount: true, LinkWatchedToAccent: false, WatchedIndicatorColor: '#22252b'
    }, extra);
}

// Starting points: applied over the defaults (any option not listed goes back to its default).
const PRESETS = {
    'Jellyfin Default': {},
    'OLED Black': {
        EnableOledBlack: true, AccentSpinner: true,
        HeaderColor: '#000000', HeaderOpacity: '1', HeaderBlur: '0', AccentProfileIcon: true,
        BorderRadius: '0.3', GridSpacing: '0.4', EnableCardShadow: false,
        CardBorderWidth: '1', CardBorderColor: '#ffffff', CardBorderOpacity: '0.12',
        EnableHoverZoom: true, EnableHoverGlow: false,
        WatchedDim: '0.25', ProgressBarHeight: '0.2',
        RibbonOpacity: '0.35', BackdropDim: '0.96',
        SubtitleStyle: 'outline'
    },
    'Minimal': {
        CustomFontFamily: 'Manrope', TextScale: '95', EnableSlimScrollbars: true,
        HeaderOpacity: '0.6', HeaderBlur: '20', HeaderTransparentTop: true, AccentProfileIcon: false,
        HideHeaderSyncPlay: true, HideHeaderCast: true,
        HomeTitleScale: '90', HomeRowSpacing: '1', HideRowSeeAll: true,
        PosterSize: 'small', BorderRadius: '0.4', GridSpacing: '0.6', EnableHoverZoom: false, EnableHoverGlow: false, EnableCardShadow: false,
        CardBorderWidth: '0', CardTitleAlign: 'left',
        WatchedDim: '0.35', ProgressBarHeight: '0.14',
        RibbonOpacity: '0', AccentDetailButtons: false, NavStyle: 'plain', HideNavIcons: true, PlainLinks: true,
        HideTagline: true, HideDetailsGroup: true, HideTags: true, HideExternalLinks: true, HideRatings: true,
        HideLanguageFlags: true, HideAlphaPicker: true, HidePlayAll: true, HideShuffle: true
    },

    // Modelled on the services' own apps: page and menu colours, type, corner sizes, focus frames, the white Play button,
    // and where they do and don't use their brand colour (mostly progress bars and badges, not text and links).
    'Netflix Red': brand('#e50914', service('#ffffff', {
        BackgroundColor: '#101010', SurfaceColor: '#181818', CustomFontFamily: 'Inter',
        HeaderColor: '#101010', HeaderOpacity: '0.95', HeaderBlur: '10', HeaderTransparentTop: true, TopBarLayout: 'centered', NavStyle: 'solid',
        HideRowSeeAll: true, HomeRowSpacing: '0.75', BannerStyle: 'card', HomeBannerStyle: 'card', LibraryTiles: 'chips',
        PosterSize: 'large', BorderRadius: '0.6', GridSpacing: '0.4', EnableHoverZoom: true, EnableHoverGlow: false, EnableCardShadow: false,
        CardBorderWidth: '0', CardTitlePosition: 'overlayHover', CardButtonBgOpacity: '0.5',
        ProgressBarHeight: '0.2', ProgressTrackerRadius: '0',
        DetailTitleScale: '130', PlayButtonShape: 'wide', SubtitleStyle: 'outline'
    })),
    'Disney+': brand('#0063e5', service('#f9f9f9', {
        BackgroundColor: '#1a1d29', SurfaceColor: '#131520', CustomFontFamily: 'Nunito Sans',
        BgGradient: 'radial', BgGradientPosition: 'top', BgGradientColor1: '#30343e', BgGradientColor2: '#1a1d29', BgGradientStrength: '1',
        HeaderColor: '#090b13', HeaderOpacity: '1', HeaderBlur: '0', HeaderTransparentTop: true, TopBarLayout: 'side', NavStyle: 'plain', HideNavIcons: false, HomeBannerStyle: 'full',
        HomeRowSpacing: '0.5',
        PosterSize: 'large', BorderRadius: '0.6', GridSpacing: '0.6', EnableHoverZoom: true, EnableCardShadow: true,
        CardBorderWidth: '3', CardBorderColor: '#f9f9f9', CardBorderOpacity: '0.1',
        EnableHoverGlow: true, GlowSize: '0', LinkGlowToAccent: false, GlowColor: '#f9f9f9',
        HideCardTitles: true, CardButtonBgOpacity: '0.5',
        ProgressBarHeight: '0.2', ProgressTrackerRadius: '0.2', ProgressPosition: 'inset',
        DetailTitleScale: '120', PlayButtonShape: 'wide'
    })),
    'Apple TV+': brand('#f5f5f7', service('#ffffff', {
        EnableOledBlack: true, SurfaceColor: '#1c1c1e', CustomFontFamily: 'Inter', GlassMenus: true, GlassOpacity: '0.6',
        HeaderColor: '#1c1c1e', HeaderOpacity: '0.55', HeaderBlur: '30', HeaderTransparentTop: true, TopBarLayout: 'floating', BannerStyle: 'cinema', HomeBannerStyle: 'tall', NavStyle: 'pill',
        HomeRowSpacing: '1',
        PosterSize: 'xlarge', BorderRadius: '0.8', GridSpacing: '0.7', EnableCardShadow: true, EnableHoverZoom: true,
        CardBorderWidth: '1', CardBorderColor: '#ffffff', CardBorderOpacity: '0.1', EnableHoverGlow: false,
        CardTitleAlign: 'left', CardButtonBgOpacity: '0.35',
        ProgressBarHeight: '0.22', ProgressTrackerRadius: '1', ProgressPosition: 'inset',
        DetailTitleScale: '120', PlayButtonShape: 'pill', SubtitleStyle: 'outline'
    })),
    'Prime Video': brand('#1a98ff', service('#ffffff', {
        BackgroundColor: '#00050d', SurfaceColor: '#191e25', CustomFontFamily: 'Open Sans',
        HeaderColor: '#00050d', HeaderOpacity: '0.95', HeaderBlur: '10', HeaderTransparentTop: true, NavStyle: 'pill', BannerStyle: 'split', HomeBannerStyle: 'split',
        HomeRowSpacing: '0.5',
        BorderRadius: '0.5', GridSpacing: '0.4', EnableHoverZoom: true, EnableCardShadow: true, CardBorderWidth: '0',
        EnableHoverGlow: true, GlowSize: '0', LinkGlowToAccent: false, GlowColor: '#ffffff',
        CardTitlePosition: 'overlayHover', CardButtonBgOpacity: '0.5',
        ProgressBarHeight: '0.22', ProgressTrackerRadius: '0',
        DetailTitleScale: '125', PlayButtonShape: 'wide', SubtitleStyle: 'outline'
    })),
    'HBO Max': brand('#9b6cff', service('#ffffff', {
        EnableOledBlack: true, SurfaceColor: '#16121f', CustomFontFamily: 'Figtree',
        BgGradient: 'radial', BgGradientPosition: 'top', BgGradientColor1: '#2b1256', BgGradientColor2: '#000000', BgGradientStrength: '0.75',
        HeaderColor: '#000000', HeaderOpacity: '0.9', HeaderBlur: '10', HeaderTransparentTop: true, TopBarLayout: 'centered', NavStyle: 'plain', HomeBannerStyle: 'tall',
        HomeRowSpacing: '0.75',
        PosterSize: 'large', BorderRadius: '0.3', GridSpacing: '0.5', EnableHoverZoom: false, EnableCardShadow: false, CardBorderWidth: '0',
        EnableHoverGlow: true, GlowSize: '0', LinkGlowToAccent: false, GlowColor: '#ffffff',
        HideCardTitles: true, CardButtonBgOpacity: '0.5',
        ProgressBarHeight: '0.2', ProgressTrackerRadius: '0.2',
        DetailTitleScale: '125', PlayButtonShape: 'pill'
    })),
    'Hulu': brand('#1ce783', service('#ffffff', {
        BackgroundColor: '#0b0c0f', SurfaceColor: '#1a1d24', CustomFontFamily: 'Figtree',
        BgGradient: 'linear', BgGradientAngle: '180', BgGradientColor1: '#1f2a33', BgGradientColor2: '#0b0c0f', BgGradientStrength: '0.8',
        HeaderColor: '#0b0c0f', HeaderOpacity: '0.95', HeaderBlur: '10', HeaderTransparentTop: true, NavStyle: 'underline', HomeBannerStyle: 'full',
        HomeRowSpacing: '0.75',
        BorderRadius: '0.3', GridSpacing: '0.5', EnableHoverZoom: true, EnableHoverGlow: false, EnableCardShadow: true, CardBorderWidth: '0',
        CardTitleAlign: 'left', CardButtonBgOpacity: '0.5',
        ProgressBarHeight: '0.25', ProgressTrackerRadius: '0',
        DetailTitleScale: '125', PlayButtonShape: 'wide'
    })),

    'Nord': {
        AccentColor: '#88c0d0', BackgroundColor: '#2e3440', SurfaceColor: '#3b4252', CustomFontFamily: 'IBM Plex Sans',
        BgGradient: 'linear', BgGradientAngle: '180', BgGradientColor1: '#3b4252', BgGradientColor2: '#2e3440', BgGradientStrength: '1',
        HeaderColor: '#3b4252', HeaderOpacity: '1', HeaderBlur: '0',
        BorderRadius: '0.6', WideTileRadius: '0.6', GridSpacing: '0.6', EnableHoverZoom: false, EnableCardShadow: false,
        CardBorderWidth: '1', CardBorderColor: '#4c566a', CardBorderOpacity: '1',
        EnableHoverGlow: true, GlowSize: '6',
        CardTitleAlign: 'left', CardButtonPlayedColor: '#a3be8c', CardButtonFavoriteColor: '#bf616a',
        LinkWatchedToAccent: false, WatchedIndicatorColor: '#a3be8c',
        ProgressTrackerColor: '#88c0d0', ProgressBarHeight: '0.25', ProgressTrackerRadius: '1',
        RibbonOpacity: '0.6', FilledPlayButton: true, PlayButtonShape: 'wide', NavStyle: 'underline'
    },
    'Purple Haze': {
        AccentColor: '#a970ff', BackgroundColor: '#0e0b16', SurfaceColor: '#1a1426', CustomFontFamily: 'Poppins',
        AppAccentGlow: false, GlassMenus: true, GlassOpacity: '0.65',
        BgGradient: 'corners', BgGradientColor1: '#6a2fb5', BgGradientColor2: '#2a0f5a', BgGradientStrength: '0.55',
        HeaderColor: '#0e0b16', HeaderOpacity: '0.5', HeaderBlur: '20',
        BorderRadius: '0.8', GridSpacing: '0.6', EnableHoverZoom: true, EnableCardShadow: true,
        CardBorderWidth: '1', CardBorderColor: '#a970ff', CardBorderOpacity: '0.35',
        EnableHoverGlow: true, GlowSize: '18', CardButtonGlow: true,
        CardTitleBold: true, CardButtonPlayedColor: '#a970ff',
        ProgressTrackerColor: '#a970ff', ProgressBarHeight: '0.3', ProgressTrackerRadius: '1',
        BannerStyle: 'hero', HideDetailPoster: true, RibbonOpacity: '0', BrightTitles: true, NavStyle: 'pill', TopBarLayout: 'floating', HomeBannerStyle: 'full',
        FilledPlayButton: true, PlayButtonShape: 'pill', AccentPlayerButtons: true
    }
};

// How the Presets dropdown groups them. Every preset must appear here once.
const PRESET_GROUPS = [
    ['Basics', ['Jellyfin Default', 'OLED Black', 'Minimal']],
    ['Streaming Services', ['Netflix Red', 'Disney+', 'Apple TV+', 'Prime Video', 'HBO Max', 'Hulu']],
    ['Colour Schemes', ['Nord', 'Purple Haze']]
];

// A preset or saved theme as one user's personal theme. "Jellyfin Default" means plain defaults. Others replace the whole
// style; what the admin chose to hide (the Hide… options) and the plain TV background carry over on top.
function personalSettings(settings, serverSettings) {
    const v = normaliseSettings(settings);
    if (!settings || !Object.keys(settings).length) return v;
    Object.keys(serverSettings || {}).forEach(k => { if (k.indexOf('Hide') === 0 || k === 'TvPlainBackground') v[k] = v[k] || serverSettings[k]; });
    return v;
}

// ---- Called by the server (Engine/ThemeEngine.cs). JSON text in, text out. ----
function tbNormalise(json) { return JSON.stringify(normaliseSettings(JSON.parse(json))); }
function tbBuild(json, useVars) { return buildCss(normaliseSettings(JSON.parse(json)), useVars); }
function tbPersonal(json, serverJson) { return JSON.stringify(personalSettings(JSON.parse(json), normaliseSettings(JSON.parse(serverJson)))); }
function tbPresets() {
    return JSON.stringify([].concat(...PRESET_GROUPS.map(([group, names]) => names.map(name => ({ name, group, settings: PRESETS[name] })))));
}
