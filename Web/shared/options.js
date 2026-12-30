// Every option, in the order the editor shows them. This is the only place an option is described:
//   id, label, type, default, options / min / max / step
//   needs       what has to be set for it to do anything: { id, on | off | set | is | not | above | below }.
//               The editor indents it under that option and greys it out with a hint.
//   essential   shown in the editor's short "Essentials" view
//   devices     where it takes effect, when that isn't everywhere ('browser', 'phone', 'tv'); deviceNote adds a remark.
//               'tv' means the standard TV apps, which only get Custom CSS: no script, no hover, no blur, classic layout.
//   keywords    everyday words for the search box
const fields = [
    { section: 'Colours & Text', group: 'Look' },
    { id: 'AccentColor', label: 'Accent Colour (buttons, tabs, highlights)', type: 'color', default: '#00a4dc', essential: true, keywords: 'primary brand highlight theme main' },
    { id: 'BackgroundColor', label: 'Page Background', type: 'color', default: '#101010', essential: true, keywords: 'bg dark page' },
    { id: 'SurfaceColor', label: 'Menus & Dialogs', type: 'color', default: '#202020', essential: true, keywords: 'popup menu dialog panel' },
    { id: 'EnableOledBlack', label: 'Force True OLED Black', type: 'checkbox', default: false, essential: true, keywords: 'amoled dark pure black' },
    { id: 'AutoAccentFromBackdrop', label: 'Match Accent to Each Title\'s Artwork (details pages)', type: 'checkbox', default: false, devices: ['browser', 'phone'], keywords: 'dynamic artwork automatic' },
    { id: 'AccentSpinner', label: 'Accent-Coloured Loading Spinner', type: 'checkbox', default: true },
    { id: 'GlassMenus', label: 'Frosted Glass Menus & Dialogs', type: 'checkbox', default: false, devices: ['browser', 'phone'], keywords: 'blur transparent see-through acrylic' },
    { id: 'GlassOpacity', label: 'Glass Opacity', type: 'range', min: '0.3', max: '1', step: '0.05', default: '0.7', needs: { id: 'GlassMenus', on: true }, devices: ['browser', 'phone'] },
    { id: 'CustomFontFamily', label: 'Google Font Name (e.g. Inter)', type: 'text', default: '', essential: true, keywords: 'typeface typography' },
    { id: 'TextScale', label: 'Text Size (%)', type: 'range', min: '80', max: '130', step: '5', default: '100', essential: true, keywords: 'font bigger smaller zoom' },
    { id: 'BrightTitles', label: 'Bright, Bold Titles (rows, posters, details)', type: 'checkbox', default: false, keywords: 'white heading headings font weight' },
    { id: 'EnableSlimScrollbars', label: 'Slim Accent Scrollbars', type: 'checkbox', default: true, devices: ['browser'], keywords: 'scroll bar' },

    { section: 'Backgrounds', group: 'Look' },
    { id: 'AppBackgroundUrl', label: 'App Background Image URL', type: 'text', default: '', essential: true, keywords: 'wallpaper picture photo image' },
    { id: 'AppBackgroundDim', label: 'Background Image Darkness', type: 'range', min: '0', max: '1', step: '0.05', default: '0.7', needs: { id: 'AppBackgroundUrl', set: true } },
    { id: 'AppAccentGlow', label: 'Soft Accent Glow at the Top of Pages', type: 'checkbox', default: false, keywords: 'glow light' },
    { id: 'BgGradient', label: 'Background Gradient', type: 'select', default: 'off', options: [['off', 'Off (solid page colour)'], ['linear', 'Linear (fade across the page)'], ['radial', 'Radial glow'], ['corners', 'Two corner glows (Disney+)']], essential: true, keywords: 'fade blend' },
    { id: 'BgGradientColor1', label: 'Gradient Colour 1', type: 'color', default: '#1f3a6e', needs: { id: 'BgGradient', not: 'off' } },
    { id: 'BgGradientColor2', label: 'Gradient Colour 2', type: 'color', default: '#101010', needs: { id: 'BgGradient', not: 'off' } },
    { id: 'BgGradientStrength', label: 'Gradient Strength', type: 'range', min: '0.1', max: '1', step: '0.05', default: '0.6', needs: { id: 'BgGradient', not: 'off' } },
    { id: 'BgGradientAngle', label: 'Gradient Angle (linear, degrees)', type: 'range', min: '0', max: '360', step: '15', default: '180', needs: { id: 'BgGradient', is: 'linear' } },
    { id: 'BgGradientPosition', label: 'Glow Position (radial)', type: 'select', default: 'top', options: [['top', 'Top'], ['top left', 'Top left'], ['top right', 'Top right'], ['center', 'Centre'], ['bottom', 'Bottom']], needs: { id: 'BgGradient', is: 'radial' } },
    { id: 'TvPlainBackground', label: 'Plain Background on TV (no image, glow or gradient)', type: 'checkbox', default: false, devices: ['tv'] },
    { id: 'BackdropDim', label: 'Title Backdrop Darkness (when Backdrops are on in Display settings)', type: 'range', min: '0', max: '1', step: '0.02', default: '0.86' },
    { id: 'BackdropBlur', label: 'Title Backdrop Blur (px)', type: 'range', min: '0', max: '20', step: '1', default: '0' },

    { section: 'Top Bar', group: 'Navigation' },
    { id: 'HeaderColor', label: 'Top Navigation Bar Colour', type: 'color', default: '#000000', essential: true, keywords: 'navbar header navigation menu bar toolbar' },
    { id: 'HeaderOpacity', label: 'Top Bar Opacity', type: 'range', min: '0', max: '1', step: '0.05', default: '0.8', essential: true, keywords: 'transparent see-through' },
    { id: 'HeaderBlur', label: 'Header Blur (px)', type: 'range', min: '0', max: '30', step: '1', default: '15', needs: { id: 'HeaderOpacity', below: 1 }, devices: ['browser', 'phone'] },
    { id: 'HeaderTransparentTop', label: 'Transparent Top Bar Until You Scroll', type: 'checkbox', default: false, essential: true, devices: ['browser', 'phone'], keywords: 'see-through scroll' },
    { id: 'TopBarLayout', label: 'Top Bar Layout', type: 'select', default: 'default', options: [['default', 'Logo and tabs on the left'], ['centered', 'Logo and tabs centred (Netflix, HBO Max)'], ['floating', 'Floating glass capsule (Apple TV+)'], ['side', 'Icon rail down the left side (Disney+)']], essential: true, keywords: 'center middle apple' },
    { id: 'NavStyle', label: 'Selected Page in the Top Bar', type: 'select', default: 'accent', options: [['accent', 'Accent colour'], ['plain', 'Bright, the others dimmed (Netflix)'], ['underline', 'Underlined (Disney+)'], ['pill', 'In a rounded capsule (Apple TV+, Prime Video)'], ['solid', 'In a solid white capsule (Netflix)']], keywords: 'tabs navigation active current menu' },
    { id: 'HideNavIcons', label: 'Hide Icons Beside Page Names', type: 'checkbox', default: false, devices: ['browser'], keywords: 'text only navigation menu' },
    { id: 'HeaderButtonPadding', label: 'Extra Side Padding: Icon Buttons (em)', type: 'range', min: '0', max: '1.5', step: '0.1', default: '0' },
    { id: 'HeaderTabPadding', label: 'Extra Side Padding: Library Tabs (em)', type: 'range', min: '0', max: '2', step: '0.1', default: '0' },
    { id: 'HeaderLogoUrl', label: 'Custom Header Logo URL', type: 'text', default: '', essential: true, keywords: 'brand image' },
    { id: 'HeaderLogoHeight', label: 'Logo Height (em)', type: 'range', min: '1', max: '5', step: '0.5', default: '2', needs: { id: 'HeaderLogoUrl', set: true } },
    { id: 'AccentProfileIcon', label: 'Accent-Coloured Profile Icon', type: 'checkbox', default: true, keywords: 'avatar user account' },
    { id: 'HideHeaderSearch', label: 'Hide Search Icon', type: 'checkbox', default: false, keywords: 'magnifier' },
    { id: 'HideHeaderCast', label: 'Hide Cast / Play-On Icon', type: 'checkbox', default: false, keywords: 'chromecast' },
    { id: 'HideHeaderSyncPlay', label: 'Hide SyncPlay Icon', type: 'checkbox', default: false, keywords: 'watch together group' },

    { section: 'Home & Library Pages', group: 'Navigation' },
    { id: 'HomeTitleScale', label: 'Row Title Size (%)', type: 'range', min: '70', max: '160', step: '5', default: '100', keywords: 'headings' },
    { id: 'HomeTitleAlign', label: 'Row Title Alignment', type: 'select', default: 'left', options: [['left', 'Left'], ['center', 'Centred']] },
    { id: 'HomeTitleIndent', label: 'Extra Row Title Indent (em)', type: 'range', min: '0', max: '3', step: '0.25', default: '0' },
    { id: 'HomeRowSpacing', label: 'Extra Space Between Rows (em)', type: 'range', min: '0', max: '4', step: '0.25', default: '0' },
    { id: 'HideMyMediaRow', label: 'Hide "My Media" Library Row', type: 'checkbox', default: false, deviceNote: 'On TV, only on models from 2023 on (older TV browsers lack :has()).' },
    { id: 'LibraryTiles', label: '"My Media" Tiles', type: 'select', default: 'default', options: [['default', 'Pictures'], ['chips', 'Small text chips (Netflix)']], needs: { id: 'HideMyMediaRow', off: true }, devices: ['browser', 'phone'], keywords: 'libraries buttons pills' },
    { id: 'HomeBannerStyle', label: 'Home Banner (Seasonal Picks Banner plugin)', type: 'select', default: 'default', options: [['default', 'As the plugin shows it'], ['full', 'Edge to edge, behind the top bar (Disney+)'], ['tall', 'Edge to edge, almost full screen (Apple TV+)'], ['split', 'Picture on the right, text on the page colour (Prime Video)'], ['card', 'Large framed card (Netflix)']], devices: ['browser'], keywords: 'hero featured slider' },
    { id: 'HideMyMediaTitles', label: 'Hide Titles Under "My Media" Tiles', type: 'checkbox', default: false, needs: { id: 'HideMyMediaRow', off: true } },
    { id: 'HideRowSeeAll', label: 'Hide Row Title Arrows (›)', type: 'checkbox', default: false },
    { id: 'HidePlayAll', label: 'Hide "Play All" Button', type: 'checkbox', default: false, keywords: 'library toolbar' },
    { id: 'HideShuffle', label: 'Hide "Shuffle" Button', type: 'checkbox', default: false, keywords: 'random library toolbar' },
    { id: 'HideAlphaPicker', label: 'Hide A–Z Letter Picker', type: 'checkbox', default: false, keywords: 'letters alphabet a-z az jump' },

    { section: 'Cards & Posters', group: 'Posters' },
    { id: 'PosterSize', label: 'Poster Size', type: 'select', default: 'default', options: [['small', 'Small (more per row)'], ['default', 'Medium (Jellyfin default)'], ['large', 'Large (Disney+)'], ['xlarge', 'Extra large (Apple TV+)']], essential: true, keywords: 'cards bigger smaller thumbnails tiles' },
    { id: 'BorderRadius', label: 'Corner Radius (em)', type: 'range', min: '0', max: '2', step: '0.1', default: '0.2', essential: true, keywords: 'rounded round corners curve' },
    { id: 'SeparateWideRadius', label: 'Different Corner Radius for Wide Tiles', type: 'checkbox', default: false },
    { id: 'WideTileRadius', label: 'Wide Tile Corner Radius (em)', type: 'range', min: '0', max: '2', step: '0.1', default: '0.2', needs: { id: 'SeparateWideRadius', on: true }, keywords: 'rounded round corners curve' },
    { id: 'GridSpacing', label: 'Poster Spacing (em)', type: 'range', min: '0', max: '2', step: '0.1', default: '0.5', essential: true, keywords: 'gap margin space between' },
    { id: 'EnableCardShadow', label: 'Drop Shadow Under Cards', type: 'checkbox', default: false, keywords: 'depth' },
    { id: 'CardBorderWidth', label: 'Card Border Width (px, 0 = none)', type: 'range', min: '0', max: '4', step: '1', default: '0', keywords: 'outline frame' },
    { id: 'CardBorderColor', label: 'Card Border Colour', type: 'color', default: '#ffffff', needs: { id: 'CardBorderWidth', above: 0 } },
    { id: 'CardBorderOpacity', label: 'Card Border Opacity', type: 'range', min: '0.1', max: '1', step: '0.05', default: '0.25', needs: { id: 'CardBorderWidth', above: 0 } },
    { id: 'EnableHoverZoom', label: 'Zoom Cards on Hover', type: 'checkbox', default: true, essential: true, devices: ['browser'], keywords: 'scale grow mouse' },
    { id: 'EnableHoverGlow', label: 'Accent Glow on Hover', type: 'checkbox', default: false, essential: true, devices: ['browser', 'tv'], deviceNote: 'TVs have no mouse, so it shows as a ring on the focused card.', keywords: 'outline ring highlight focus' },
    { id: 'GlowSize', label: 'Hover Glow Size (px)', type: 'range', min: '0', max: '40', step: '1', default: '14', needs: { id: 'EnableHoverGlow', on: true }, devices: ['browser', 'tv'], deviceNote: 'TVs have no mouse, so it shows as a ring on the focused card.' },
    { id: 'LinkGlowToAccent', label: 'Hover Glow Uses Accent Colour', type: 'checkbox', default: true, needs: { id: 'EnableHoverGlow', on: true }, devices: ['browser', 'tv'], keywords: 'ring outline' },
    { id: 'GlowColor', label: 'Hover Glow Colour', type: 'color', default: '#ffffff', needs: { id: 'LinkGlowToAccent', off: true }, devices: ['browser', 'tv'], keywords: 'ring outline frame' },

    { section: 'Card Titles', group: 'Posters' },
    { id: 'HideCardTitles', label: 'Hide Titles Under Cards', type: 'checkbox', default: false, keywords: 'names labels' },
    { id: 'CardTitlePosition', label: 'Title Position', type: 'select', default: 'below', options: [['below', 'Below the poster'], ['overlay', 'On the poster (Apple TV+)'], ['overlayHover', 'On the poster, only on hover / focus (Netflix)']], needs: { id: 'HideCardTitles', off: true }, essential: true, keywords: 'names labels overlay' },
    { id: 'KeepEpisodeNames', label: 'Always Show Names on Episodes & Continue Watching', type: 'checkbox', default: false, keywords: 'titles next up hidden hover' },
    { id: 'CardTitleLines', label: 'Card Title Lines', type: 'select', default: '1', options: [['1', 'One line (cut off with …)'], ['2', 'Up to two lines']], needs: { id: 'HideCardTitles', off: true } },
    { id: 'CardTitleAlign', label: 'Card Title Alignment', type: 'select', default: 'center', options: [['center', 'Centred'], ['left', 'Left']], needs: { id: 'HideCardTitles', off: true } },
    { id: 'CardTitleBold', label: 'Bold Card Titles', type: 'checkbox', default: false, needs: { id: 'HideCardTitles', off: true } },

    { section: 'Card Buttons (⋮ menu, played, favourite, play)', group: 'Posters' },
    { id: 'CardButtonColor', label: 'Button Icon Colour', type: 'color', default: '#ffffff', keywords: 'icons overlay' },
    { id: 'LinkPlayedToAccent', label: 'Played Tick Uses Accent Colour', type: 'checkbox', default: true, keywords: 'tick check seen' },
    { id: 'CardButtonPlayedColor', label: 'Played Tick Colour (when marked played)', type: 'color', default: '#00a4dc', needs: { id: 'LinkPlayedToAccent', off: true } },
    { id: 'CardButtonFavoriteColor', label: 'Favourite Heart Colour (when favourited)', type: 'color', default: '#cc3333' },
    { id: 'CardButtonBgOpacity', label: 'Button Background Darkness', type: 'range', min: '0', max: '1', step: '0.05', default: '0' },
    { id: 'CardButtonGlow', label: 'Glowing Buttons (each glows in its own colour)', type: 'checkbox', default: false },
    { id: 'HideCardOverlayButtons', label: 'Hide Card Buttons (shown on hover)', type: 'checkbox', default: false, devices: ['browser', 'phone'], keywords: 'icons overlay' },

    { section: 'Watched & Progress', group: 'Posters' },
    { id: 'LinkWatchedToAccent', label: 'Watched Badge Uses Accent Colour', type: 'checkbox', default: true, essential: true, keywords: 'tick check seen played' },
    { id: 'WatchedIndicatorColor', label: 'Watched Badge Colour', type: 'color', default: '#00a4dc', needs: { id: 'LinkWatchedToAccent', off: true } },
    { id: 'AutoBadgeText', label: 'Badge Text Colour: Automatic (black or white)', type: 'checkbox', default: true },
    { id: 'BadgeTextColor', label: 'Badge Text Colour (play count & tick)', type: 'color', default: '#ffffff', needs: { id: 'AutoBadgeText', off: true } },
    { id: 'HideUnwatchedCount', label: 'Hide Unwatched Episode Count', type: 'checkbox', default: false, keywords: 'number badge series' },
    { id: 'WatchedDim', label: 'Dim Watched Items', type: 'range', min: '0', max: '0.8', step: '0.05', default: '0', keywords: 'seen played viewed darker' },
    { id: 'LinkProgressToAccent', label: 'Progress Bar Uses Accent Colour', type: 'checkbox', default: true, essential: true, keywords: 'resume continue watching bar' },
    { id: 'ProgressTrackerColor', label: 'Progress Bar Colour', type: 'color', default: '#00a4dc', needs: { id: 'LinkProgressToAccent', off: true }, essential: true, keywords: 'resume continue watching bar' },
    { id: 'ProgressPosition', label: 'Progress Bar Position', type: 'select', default: 'bottom', options: [['bottom', 'Along the bottom edge'], ['inset', 'Floating inside the poster (Disney+ / Apple TV+)'], ['top', 'Along the top edge']] },
    { id: 'BadgePosition', label: 'Watched Badge Position', type: 'select', default: 'topRight', options: [['topRight', 'Top right'], ['topLeft', 'Top left']], keywords: 'tick check corner' },
    { id: 'ProgressBarHeight', label: 'Progress Bar Thickness (em)', type: 'range', min: '0.1', max: '0.8', step: '0.02', default: '0.28' },
    { id: 'ProgressTrackerRadius', label: 'Progress Bar Rounding (em)', type: 'range', min: '0', max: '1', step: '0.1', default: '0' },

    { section: 'Ratings & Badges (all pages)', group: 'Posters' },
    { id: 'HideRatings', label: 'Hide Star & Critic Ratings', type: 'checkbox', default: false, keywords: 'stars imdb rotten tomatoes score' },
    { id: 'HideAgeRating', label: 'Hide Age Rating (PG-13, 15, TV-MA…)', type: 'checkbox', default: false, keywords: 'parental certificate' },
    { id: 'HideLikeDislike', label: 'Hide Favourite (Heart) Button', type: 'checkbox', default: false, keywords: 'heart favourite' },
    { id: 'HideLanguageFlags', label: 'Hide Language Flags (Jellyfin Enhanced)', type: 'checkbox', default: false, devices: ['browser', 'phone'] },

    { section: 'Detail Page: Banner & Title', group: 'Details' },
    { id: 'BannerStyle', label: 'Banner Style', type: 'select', default: 'default', options: [['default', 'Banner with a title ribbon (Jellyfin default)'], ['hero', 'Large, fading into the page, buttons under the title (Disney+)'], ['cinema', 'Full screen (Apple TV+)'], ['split', 'Picture on the right, text on the page colour (Prime Video)'], ['card', 'Large framed card (Netflix)']], essential: true, devices: ['browser', 'phone'], keywords: 'hero backdrop netflix disney full' },
    { id: 'BannerDim', label: 'Banner Darkness', type: 'range', min: '0', max: '0.9', step: '0.05', default: '0', essential: true, keywords: 'backdrop hero darker' },
    { id: 'BannerBlur', label: 'Banner Blur (px)', type: 'range', min: '0', max: '20', step: '1', default: '0', keywords: 'backdrop hero' },
    { id: 'RibbonOpacity', label: 'Title Ribbon Background Opacity (uses Menus colour)', type: 'range', min: '0', max: '1', step: '0.05', default: '0.8', devices: ['browser', 'phone'] },
    { id: 'DetailTitleScale', label: 'Title Size (%)', type: 'range', min: '60', max: '140', step: '5', default: '100', keywords: 'name heading' },
    { id: 'DetailAlign', label: 'Title, Info & Buttons Alignment', type: 'select', default: 'left', options: [['left', 'Left (Netflix)'], ['center', 'Centred, logo on top (Apple TV+)']], essential: true, keywords: 'center middle apple' },
    { id: 'HideDetailPoster', label: 'Hide Poster', type: 'checkbox', default: false },
    { id: 'DetailPosterSide', label: 'Poster Side', type: 'select', default: 'left', options: [['left', 'Left'], ['right', 'Right']], needs: { id: 'HideDetailPoster', off: true }, devices: ['browser', 'tv'], deviceNote: 'Phones always show the poster above the text.' },
    { id: 'HideDetailLogo', label: 'Hide Title Logo Image', type: 'checkbox', default: false },

    { section: 'Detail Page: Info', group: 'Details' },
    { id: 'HideDetailMiscInfo', label: 'Hide Secondary Info Line (end time, etc.)', type: 'checkbox', default: false },
    { id: 'HideGenres', label: 'Hide Genres', type: 'checkbox', default: false },
    { id: 'HideTagline', label: 'Hide Tagline', type: 'checkbox', default: false },
    { id: 'HideDetailsGroup', label: 'Hide Director / Writer / Studio List', type: 'checkbox', default: false },
    { id: 'HideTags', label: 'Hide Tags', type: 'checkbox', default: false },
    { id: 'HideExternalLinks', label: 'Hide External Links (IMDb, TMDB…)', type: 'checkbox', default: false },
    { id: 'DescriptionFirst', label: 'Description Above the Video / Audio / Subtitle Rows', type: 'checkbox', default: false, devices: ['browser', 'phone'], keywords: 'overview order synopsis' },
    { id: 'PlainLinks', label: 'Links in the Text Colour (cast, studio, genres…)', type: 'checkbox', default: false, keywords: 'accent link colour' },
    { id: 'HideTrackSelects', label: 'Hide Version / Audio / Subtitle Dropdowns', type: 'checkbox', default: false },
    { id: 'HideAudioLanguages', label: 'Hide Audio Languages on Details Page (Jellyfin Enhanced)', type: 'checkbox', default: false, devices: ['browser', 'phone'] },

    { section: 'Detail Page: Buttons', group: 'Details' },
    { id: 'AccentDetailButtons', label: 'Accent-Coloured Detail Buttons (Play, Trailer…)', type: 'checkbox', default: true, essential: true },
    { id: 'FilledPlayButton', label: 'Solid Accent Play / Resume Button', type: 'checkbox', default: false, essential: true, keywords: 'resume' },
    { id: 'PlayButtonShape', label: 'Solid Play Button Shape', type: 'select', default: 'round', options: [['round', 'Round icon'], ['wide', 'Wide, with its name (Netflix, Disney+)'], ['pill', 'Capsule, with its name (Apple TV+)']], needs: { id: 'FilledPlayButton', on: true }, essential: true, keywords: 'label text resume' },
    { id: 'LinkPlayToAccent', label: 'Solid Play Button Uses Accent Colour', type: 'checkbox', default: true, needs: { id: 'FilledPlayButton', on: true }, keywords: 'resume' },
    { id: 'PlayButtonColor', label: 'Solid Play Button Colour', type: 'color', default: '#ffffff', needs: { id: 'LinkPlayToAccent', off: true }, keywords: 'resume white' },
    { id: 'HideTrailerBtn', label: 'Hide Trailer', type: 'checkbox', default: false },
    { id: 'HideDownloadBtn', label: 'Hide Download', type: 'checkbox', default: false },
    { id: 'HideInstantMixBtn', label: 'Hide Instant Mix', type: 'checkbox', default: false },
    { id: 'HideSplitBtn', label: 'Hide Split Versions', type: 'checkbox', default: false },
    { id: 'HidePlayedBtn', label: 'Hide Mark Played', type: 'checkbox', default: false },
    { id: 'HideMoreBtn', label: 'Hide ⋮ More (also hides Edit Metadata, Edit Images, Identify and Delete there)', type: 'checkbox', default: false },

    { section: 'Detail Page: Sections & Episodes', group: 'Details' },
    { id: 'HideNextUp', label: 'Hide Next Up', type: 'checkbox', default: false },
    { id: 'NextUpLayout', label: 'Next Up Layout (series pages)', type: 'select', default: 'featured', options: [['featured', 'Large, details beside the image (Apple TV+)'], ['default', 'Small card (Jellyfin default)']], needs: { id: 'HideNextUp', off: true } },
    { id: 'NextUpScale', label: 'Next Up Size (%)', type: 'range', min: '60', max: '160', step: '10', default: '100', needs: { id: 'NextUpLayout', is: 'featured' }, keywords: 'bigger smaller episode' },
    { id: 'HideCastCrew', label: 'Hide Cast & Crew (incl. Guest Stars)', type: 'checkbox', default: false, keywords: 'actors people' },
    { id: 'HideMoreFrom', label: 'Hide "More From Season / Artist"', type: 'checkbox', default: false },
    { id: 'HideSpecials', label: 'Hide Special Features', type: 'checkbox', default: false },
    { id: 'HideScenes', label: 'Hide Scenes / Chapters', type: 'checkbox', default: false },
    { id: 'HideSimilar', label: 'Hide More Like This', type: 'checkbox', default: false, keywords: 'recommendations' },
    { id: 'HideCollections', label: 'Hide Collections / Music Videos / Extra Parts', type: 'checkbox', default: false },
    { id: 'EpisodeThumbScale', label: 'Episode Thumbnail Size (%)', type: 'range', min: '60', max: '160', step: '10', default: '100', keywords: 'season' },
    { id: 'HideEpisodeOverview', label: 'Hide Episode Descriptions', type: 'checkbox', default: false },

    { section: 'Video Player', group: 'Player' },
    { id: 'AccentPlayer', label: 'Accent Player Timeline, Volume & Sliders', type: 'checkbox', default: true, keywords: 'seek bar volume' },
    { id: 'AccentPlayerButtons', label: 'Accent Player Buttons (pause, skip, rewind…)', type: 'checkbox', default: false },
    { id: 'SubtitleStyle', label: 'Subtitle Style', type: 'select', default: 'default', options: [['default', 'Default (each user\'s subtitle settings)'], ['outline', 'White with black outline'], ['yellow', 'Yellow with black outline'], ['boxed', 'White on dark box'], ['bold', 'Bold white with outline']], essential: true, keywords: 'captions cc' },
    { id: 'SubtitleScale', label: 'Subtitle Size (%)', type: 'range', min: '50', max: '200', step: '10', default: '100', essential: true, keywords: 'captions cc' },

    { section: 'Login Page', group: 'Extras' },
    { id: 'LoginBackgroundUrl', label: 'Background Image URL', type: 'text', default: '', essential: true, keywords: 'sign in wallpaper' },
    { id: 'LoginBackgroundBlur', label: 'Background Blur (px)', type: 'range', min: '0', max: '20', step: '1', default: '0', needs: { id: 'LoginBackgroundUrl', set: true } },
    { id: 'LoginLogoUrl', label: 'Logo Image URL (above the form)', type: 'text', default: '' },
    { id: 'LoginWelcomeText', label: 'Welcome Text', type: 'text', default: '', keywords: 'sign in message' },
    { id: 'HideForgotPassword', label: 'Hide "Forgot Password" Button', type: 'checkbox', default: false },

    { section: 'Night Mode & Personal Themes', group: 'Extras' },
    { id: 'NightMode', label: 'Dim the App at Night', type: 'checkbox', default: false, essential: true, devices: ['browser', 'phone'], keywords: 'dark dim bedtime evening schedule' },
    { id: 'NightStart', label: 'Night Starts (hour, 24h)', type: 'range', min: '0', max: '23', step: '1', default: '22', needs: { id: 'NightMode', on: true }, devices: ['browser', 'phone'] },
    { id: 'NightEnd', label: 'Night Ends (hour, 24h)', type: 'range', min: '0', max: '23', step: '1', default: '7', needs: { id: 'NightMode', on: true }, devices: ['browser', 'phone'] },
    { id: 'NightDim', label: 'Night Dimming', type: 'range', min: '0', max: '0.6', step: '0.05', default: '0.2', needs: { id: 'NightMode', on: true }, devices: ['browser', 'phone'] },
    { id: 'NightOled', label: 'Use True Black at Night', type: 'checkbox', default: true, needs: { id: 'NightMode', on: true }, devices: ['browser', 'phone'] },
    { id: 'AllowUserThemes', label: 'Let Every User Pick a Personal Theme (adds "My Theme" to their menu)', type: 'checkbox', default: false, essential: true, devices: ['browser', 'phone'], deviceNote: 'TV apps always use the server theme.', keywords: 'personal per user my theme' }
];

const optionById = {};
fields.forEach(f => { if (f.id) optionById[f.id] = f; });

function defaultValues() {
    const d = {};
    fields.forEach(f => { if (f.id) d[f.id] = f.default; });
    return d;
}

// Is what an option needs set? True for options that don't need anything.
function needMet(f, v) {
    if (f.id === 'TvPlainBackground') return !!String(v.AppBackgroundUrl || '').trim() || !!v.AppAccentGlow || v.BgGradient !== 'off';
    const n = f.needs;
    if (!n) return true;
    const cur = v[n.id];
    if (n.on) return !!cur;
    if (n.off) return !cur;
    if (n.set) return !!String(cur || '').trim();
    if (n.is !== undefined) return cur === n.is;
    if (n.not !== undefined) return cur !== n.not;
    if (n.above !== undefined) return Number(cur) > n.above;
    if (n.below !== undefined) return Number(cur) < n.below;
    return true;
}

// Settings from anywhere (a save, an import, a preset, an older version), made complete and safe to build CSS from:
// missing options get their default, and values that don't fit the option's type are replaced by it, so a theme code
// from someone else can't slip its own CSS in.
function normaliseSettings(saved) {
    saved = saved && typeof saved === 'object' ? saved : {};
    const v = {};
    fields.forEach(f => {
        if (!f.id) return;
        const x = saved[f.id];
        v[f.id] = f.default;
        if (x === undefined || x === null) return;
        if (f.type === 'checkbox') v[f.id] = x === true || x === 'true';
        else if (f.type === 'color') { if (/^#[0-9a-f]{6}$/i.test(x)) v[f.id] = String(x).toLowerCase(); }
        else if (f.type === 'select') { if (f.options.some(o => o[0] === String(x))) v[f.id] = String(x); }
        else if (f.type === 'range') {
            const n = parseFloat(x);
            if (isFinite(n)) v[f.id] = String(Math.min(Math.max(n, Number(f.min)), Number(f.max)));
        } else v[f.id] = String(x);
    });
    // "Uses accent" switches added in 1.3. In older themes, a colour equal to the accent, or never moved off Jellyfin's
    // blue, follows the accent; any other colour was picked on purpose and stays.
    const follows = (id) => v[id] === v.AccentColor || v[id] === optionById[id].default;
    if (saved.LinkProgressToAccent === undefined) v.LinkProgressToAccent = follows('ProgressTrackerColor');
    if (saved.LinkPlayedToAccent === undefined) v.LinkPlayedToAccent = follows('CardButtonPlayedColor');
    return v;
}
