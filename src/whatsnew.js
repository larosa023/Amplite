import { roll } from './motion.js';
// "What's new" after an update: the notes for every version since the one you last saw.
// Newest first. Each item: [text, optional page to open].
export const NOTES = {
  '1.50.0': [
    ['Setlists: turn a real concert’s setlist into a playlist, in the order the songs were played. Open Concerts → Setlists, or Setlists on an artist’s page. Each show on Concerts near you has a Setlist button too', 'setlists'],
    ['Likely setlist: for a show you’re going to, the songs an artist has played at most of their recent shows, in their usual order, so you can learn them before you go'],
    ['Setlists come from setlist.fm, which needs a free key from a setlist.fm account (Settings → Connections). Without one you can paste a list of songs'],
    ['Auto DJ: each song blends into the next like a DJ set. The ending song plays a little faster or slower so both share a tempo, the beats line up, and the bass changes over in the middle. Turn it on in the queue panel or Settings → Audio. It works when Amplite’s built-in player is playing'],
    ['DJ order: playlists can sort so each song leads into the next by key and tempo. Pick DJ order from the sort menu, then press play'],
    ['Album backlog: saved albums you haven’t finished, with how far you’ve got in each. Carry on picks up at the first song you haven’t heard, and the check mark ticks an album off. Add any album with the Backlog button on its page', 'backlog'],
  ],
  '1.49.0': [
    ['The full-screen visuals and the Mini Amp’s bars now move to the music itself: bass, drums and treble, in time with what you hear. In full screen, press V to pick a visual. This works when Amplite’s built-in player is playing. On your phone or another speaker, they move on their own as before'],
    ['Every update now has to pass a full set of checks before it reaches you: playing, skipping, the queue, lyrics, crossfade, podcasts, the sleep timer and every page in every look'],
    ['Fixed: with crossfade on, the sleep timer’s End of this song never stopped the music'],
    ['Fixed: turning the volume down or muting during a crossfade now quiets the song that’s fading out too'],
    ['Fixed: crossfade now notices when you change what plays next, so songs from the same album still run straight together'],
    ['Fixed: a song you queued could be missing after a restart if the playlist you were playing also had it'],
    ['Fixed: in full screen, songs without lyrics sit in the middle again, and the buttons no longer cover Up next'],
    ['Fixed: rating a song for the first time shows its stars in the list right away'],
  ],
  '1.48.0': [
    ['Three new extras in Settings → General → Extra features. Each stays off until you switch it on, and while it’s off nothing of it loads or runs'],
    ['Podcasts: a Podcasts page in the sidebar where you follow shows and find new ones. Every episode picks up where you stopped, in Amplite or on your phone'],
    ['Music videos: in the full-screen view, a song’s official video plays behind it, muted and in time with the music, when the song has one. The video button there switches back to the cover'],
    ['Taskbar controls (previous, play, next and like on Amplite’s taskbar preview) are now one of the extras, so they’re off until you switch them back on'],
    ['Sample finder: About this song now shows which songs it samples and which songs sampled it. Click one to play it'],
  ],
  '1.47.0': [
    ['Motion for the new things in 1.46. With crossfade on, the old cover in the player melts into the new one over the same seconds the songs fade together'],
    ['Rating a song lights its stars up one after another, and the star in the player bar fills last. Turning private listening on or off sends a soft dark wipe across the player bar'],
    ['The translated line in the lyrics eases into place under the line being sung. Songs found while importing a playlist get a check that draws itself'],
    ['New concerts near you spring up like tickets on the Concerts page, and blocking a song draws a line through its name before it dims'],
  ],
  '1.46.0': [
    ['Crossfade: in Settings → Audio, songs can fade into each other for up to 12 seconds. Songs from the same album still play straight through, and with it off they run together with no gap, as before'],
    ['Pick your speakers or headphones from the new headphones button next to the volume. The music moves over right away, without stopping'],
    ['Songs you queue now come back after a restart, and the queue has a Save as playlist button'],
    ['Block songs or artists from their right-click menu. They’re left out of shuffle, radio, mixes and the playlist maker, and skipped if anything else plays one. Settings → General lists them'],
    ['Rate songs with one to five stars: the star in the player bar, the right-click menu, or Alt+1 to 5. Top rated on the Playlists page lists them, and playlists can sort by your rating', 'rated'],
    ['Lyrics translation: the globe button in the lyrics panel puts your language under each line'],
    ['Tempo and key: About this song shows each song’s BPM and key, and playlists can sort by tempo or key'],
    ['Smart playlists that fill themselves from rules, like songs you loved but haven’t played in a month. They refresh every day', 'playlists'],
    ['Import a playlist from YouTube, YouTube Music or Apple Music, or paste a list of songs', 'playlists'],
    ['History: every song you’ve played, by day, with search', 'history'],
    ['Concerts near you: set your town in Settings → Connections and Amplite tells you when artists you play a lot announce a show nearby', 'concerts'],
    ['Release Radar: every Friday, a playlist in your Spotify with the newest songs from your artists'],
    ['Listen together: start a session from the account menu, share the code, and a friend with Amplite hears the same song at the same moment'],
    ['Private listening in the account menu keeps what you play out of your history, Last.fm and Discord until you turn it off'],
  ],
  '1.45.0': [
    ['A fifth set of animations from the animation hub. Right-click and ⋯ menus now grow out of the spot you clicked, with their items settling in one after another'],
    ['Liking the song that’s playing sends a small heart up to Liked Songs in the sidebar. Next and previous slide their arrows the way you’re going, and turning shuffle on swings its arrows across each other'],
    ['Following an artist fills the button with your accent color and draws a check. The New releases bell rings when new songs arrive'],
    ['Opening the playlist or album that’s playing runs a soft shine across the song that’s on, and picking a look flips its tile over to a check first'],
  ],
  '1.44.4': [
    ['Uses less graphics memory with every look: Amplite now draws its pages on the processor and lets the graphics card put them together, so the graphics part of Amplite no longer keeps its own drawing caches. Blur, glass and animations still run on the graphics card, and everything looks the same'],
  ],
  '1.44.3': [
    ['Uses less graphics memory with the Spotlight, Nocturne, Halo and Liquid Glass looks: the faded-out background picture behind the app is let go once the new one has faded in, instead of staying ready in the background'],
  ],
  '1.44.2': [
    ['Settings → About now shows the same memory number as Task Manager, with a breakdown underneath (app, pages, graphics, helpers, audio engine). In 1.44.1 it counted memory Windows sets aside but doesn’t use, so it showed far too much'],
    ['Uses less memory while music plays: covers and pages you’ve left are let go sooner, and every couple of minutes when you’re not clicking around'],
  ],
  '1.44.1': [
    ['Fixed: the phone remote’s QR code showed as a blank white square in Settings → Connections'],
    ['Fixed: the Mini Amp could stop updating its screen after the song changed'],
    ['Uses less memory: Spotify’s long list of countries for every song is dropped as soon as it arrives, old replies are let go after two minutes, and short-lived data is cleared sooner'],
    ['Settings → About shows how much memory Amplite is using right now, the same way Task Manager counts it'],
  ],
  '1.44.0': [
    ['A fourth set of ten animations from the animation hub. Moving over the progress bar shows a small bubble with the time you’d jump to, and changing the volume fills a ring around the speaker button'],
    ['The Mini Amp types each new song title onto its screen with a blinking cursor, and changing its skin makes the screen flicker like an old display'],
    ['A new playlist drops into the sidebar with a short glow. Picking an equalizer preset flips its name over like a train station board'],
    ['In full screen, pressing V shrinks the old visual away and grows the new one in. Desktop lyrics now rise in from below and float off the top when a line ends'],
    ['The phone remote’s QR code draws itself in, and in Settings → Keyboard shortcuts the key you press lights up in the list'],
  ],
  '1.43.0': [
    ['A third set of ten animations from the animation hub. Dragging songs onto a sidebar playlist makes it swell as you hover, and deleting a playlist tips its row into a small bin while the others close the gap'],
    ['After a Last.fm import, the Stats bars grow up from the bottom as the plays land. The sleep timer’s last three seconds count down on the moon button, and the moon sets when the music stops'],
    ['Search results come in left to right instead of all at once, and each month on your music timeline turns over like a calendar page the first time you scroll to it'],
    ['In full screen, the Up next line grows into a small card with the next song’s cover for the last 20 seconds of a song'],
    ['The side panel slides toward the tab you pick (Queue, Lyrics or Info), a playlist folder drops its playlists out one by one when it opens, and saving a backup shows a page flying into a folder'],
  ],
  '1.42.0': [
    ['Ten more animations from the animation hub. Turning on shuffle with the queue open deals the songs out like cards, and the Mini Amp pops open with its cover dropping into place'],
    ['The playlist under the Mini Amp folds down with its songs coming in one at a time, and the playlist cover maker drops the album covers into the grid before the title stamps on'],
    ['Saving a theme in the theme maker gathers its colors at the Save button and washes them across the app. Turning on Lite mode lets a few last sparks drift off the switch'],
    ['Pinning a playlist slides it up the sidebar into the pinned spot. On Stats, a small flame flickers next to your listening streak'],
    ['Friends slide in when you open the page, with moving bars next to anyone listening right now. When music moves between this PC and another speaker, dots travel from one to the other'],
  ],
  '1.41.0': [
    ['Ten new animations from the animation hub. Starting an artist’s Radio sends rings out from their photo while it’s being made, and an artist page opens with the backdrop, photo, name and play button arriving in turn'],
    ['Add to queue: a dot flies from the song to the queue button, which shows +1. Repeat spins once when you turn it on, and the small 1 pops when it repeats just this song'],
    ['Stats: your top three artists stand on a podium with a crown on number one, and the streak calendar lights up week by week'],
    ['The equalizer’s sliders rise into place when you open it, Make a playlist brings its songs in one by one with a small spark, and the playlist health check ticks off each playlist as it goes'],
    ['When playback drops and Amplite picks it back up, a small signal shows on the progress bar instead of a notice. With fewer animations or Lite mode on, you still get the notice'],
  ],
  '1.40.2': [
    ['Lyrics are in time with the music. They could run about half a second early, most of all after skipping around or when one song ran into the next. Amplite’s player now says exactly what you’re hearing, and the lyrics follow that'],
    ['The words of a line fill at the singer’s pace, with longer words taking longer, instead of at one fixed speed'],
    ['New: Settings → General → Lyrics timing, for Bluetooth headphones and other speakers that play a little late'],
    ['Lyrics timed to a different version of a song show as plain words instead of drifting'],
  ],
  '1.40.1': [
    ['The progress bar picker moved to the palette button’s Look panel: 15 tiles, each a small preview of the bar, and the one you pick is outlined. Click a tile and the player changes right away. It’s in Settings → Looks too'],
  ],
  '1.40.0': [
    ['Pick your progress bar: 15 styles in Settings → General → Motion → Progress bar, like Pill, Bars, Blocks, Knob, Neon and Gradient. The bar changes as soon as you click one'],
    ['The on and off switches in Settings stretch while you press them'],
    ['Main buttons ripple out from where you press'],
    ['Notices that say something is done, like Created, Saved or Added, start with a check that draws itself'],
    ['Saving a new playlist without a name shakes the name box'],
    ['They’re off in lite mode, and when Windows is set to show fewer animations'],
  ],
  '1.39.0': [
    ['In Settings → Equalizer, a curve shows the shape of your EQ, and picking a preset springs the sliders and the curve to it'],
    ['When a notice offers Undo, a ring next to it runs down so you can see how long you have'],
    ['A song you remove from a playlist sweeps away, and the songs below slide up to close the gap'],
    ['On Stats, the big numbers roll into place when the page opens or you change the range'],
    ['With the sleep timer on, a thin line under the moon shrinks as the time runs out'],
    ['Pinning an album, playlist or artist pops the pin with a little burst'],
    ['Copy buttons draw a check and say Copied'],
    ['The New releases count in the sidebar gives a little hop when it goes up'],
    ['The version number on this card rolls up after an update'],
    ['They’re off in lite mode, and when Windows is set to show fewer animations'],
  ],
  '1.38.0': [
    ['Full screen opens from the cover: it lifts out of the page and grows into place, then flies back when you close it'],
    ['Four full screen visuals in your album’s colors: silk ribbon, flow lines, kaleidoscope and a city at night. Press V, or the sparkle button, to switch between them'],
    ['The progress bar ripples while music plays and goes flat when you pause'],
    ['Covers lean toward your mouse and catch the light'],
    ['Pages slide in from the direction you’re heading, and cards arrive one after another'],
    ['Hover a name that’s too long to fit and it scrolls so you can read all of it'],
    ['New Motion section in Settings → General, to turn off the wavy bar, 3D covers or moving pages'],
    ['Fixed: in Nocturne, the full screen button could end up under Up next'],
  ],
  '1.37.0': [
    ['Lyrics fill in as they’re sung, on Home, in the lyrics panel and in full screen, and stay in time when you pause or skip around'],
    ['Picking a look, theme or highlight color spreads it out from where you clicked'],
    ['A new song’s color sweeps across the background from the cover in the player (Liquid Glass, Nocturne, Spotlight and Halo)'],
    ['Next slides the cover one way and Previous slides it back the other'],
    ['Fixed: opening lyrics could push the whole app up a little'],
    ['Fixed: in Spotlight, the middle cover disappeared after pressing Previous'],
  ],
  '1.36.2': [
    ['Liquid Glass: the sidebar ends above the player bar instead of running behind it, and the bar has the same space on the left and right'],
  ],
  '1.36.1': [
    ['The on/off switches in Settings are easy to read in every look and color. With a white highlight color, the knob used to disappear'],
    ['Icons and text on pale highlight colors are dark now, so they stand out'],
  ],
  '1.36.0': [
    ['New animations from the animation hub: play turns into pause, the heart fills up and glows, and mute draws its slash'],
    ['The album or playlist cover you click grows into its page'],
    ['Adding a song to a playlist sends its cover flying into the sidebar, with a +1'],
    ['Shuffling with the queue open slides the songs to their new places'],
    ['The highlight glides between pages and settings, little bars move next to the song that’s playing, and the looks flip in when you open the picker'],
    ['They’re off in lite mode, and when Windows is set to show fewer animations'],
    ['Fixed: with lots of playlists, the “Add to playlist” menu ran off the top of the screen. It scrolls now, and lists every playlist instead of the first 40'],
    ['Fixed: the big Liked Songs cover was dark instead of colored'],
  ],
  '1.35.0': [
    ['Much faster: Liked Songs and big playlists open right away and fill in as they load, instead of waiting for every song. Only the rows you can see are kept in memory, so even thousands of songs scroll smoothly'],
    ['Liked Songs and playlists now show up to 10,000 songs. Before, Liked Songs stopped at 2,000 and playlists at 2,500'],
    ['Pick up where you left off: after a restart, your last song is waiting in the player. Press play and it carries on from the same spot and playlist'],
    ['Reorder your playlists: drag songs up or down to move them, one or several at a time, with Undo. The dates you added them stay the same'],
    ['Go to the song that’s playing: press J, or the target button next to Sort, in any playlist or Liked Songs'],
    ['Fixed: buttons on Timeline and Friends could act several times after you had visited the page more than once, for example saving the same month as several playlists. It also slowly used more memory'],
    ['Fixed: when the connection to Spotify dropped, Amplite could try to restart the song several times at once'],
    ['Fixed: a volume change could be missed now and then'],
    ['Stats does less work when it opens, especially with a long history'],
  ],
  '1.34.0': [
    ['Quick search: press Ctrl + K anywhere in Amplite, type a song, artist, playlist or page, and press Enter to play it or go there. Ctrl + Enter adds a song to the queue'],
    ['Sleep timer: the moon button next to the volume. Pick 15 minutes, 30 minutes, 1 hour or the end of this song. The music fades out and pauses, and your volume is back to normal next time'],
    ['Backup and restore, in Settings → About: your listening history, folders, pins, looks and settings in one file. Sign-ins aren’t in it'],
    ['Playlist folders in the sidebar: right-click a playlist → Move to folder, or drag it onto one. They’re kept on this PC, because Spotify doesn’t share its own folders with other apps'],
    ['Fixed: Amplite could sign you out if it started before your internet was up, or if Spotify was slow to answer. Now you stay signed in and it keeps trying until it gets through'],
    ['If something crashes, Amplite saves a report on this PC by itself so it can be fixed. Nothing is sent anywhere'],
  ],
  '1.33.2': [
    ['The ⋯ button on a playlist works again. Its menu opened and closed again in the same click, so nothing seemed to happen. Now it opens under the button, a second click or Esc closes it, and it works from the keyboard too'],
  ],
  '1.33.1': [
    ['Artist pages no longer get stuck on the loading dots. The page could draw and then be covered by the loading dots while “Fans also like” was still looking up similar artists. Now the page shows as soon as it’s ready and the rest fills in'],
    ['If Spotify doesn’t answer, Amplite stops waiting after a few seconds, tries once more, then shows Try again instead of loading forever. Leaving an artist’s page also stops loading the rest of their releases in the background'],
  ],
  '1.33.0': [
    ['Artist pages: Popular is now the artist’s real top 10, in the same order as Spotify’s app. Before, Amplite guessed it from a search, which could miss songs or show fewer than 10 when another artist had the same name. Show more keeps going through their songs'],
    ['Artist pages: the discography is complete. Albums, singles and the rest show their real totals, and a tab loads every release when you open it, not only the first 100'],
    ['Artist pages: new All songs tab under Discography, with every song from their albums and singles, newest first and each song once'],
    ['Artist pages: Fans also like now shows without a Last.fm key too'],
    ['Search works more like Spotify’s: a Top result first (Spotify’s best match), then songs, artists, albums and playlists. The chips at the top show just one kind with many more results, and Show all jumps there'],
    ['Search finds more: when you type “song - artist” or “song by artist”, Amplite also searches it that way when the first search finds little'],
    ['Liquid Glass look: the hover drop now forms right where your cursor is instead of flying in from far-off spots, and only slides to nearby buttons and rows'],
  ],
  '1.32.3': [
    ['Liquid Glass look: hovering is liquid glass now. Instead of a flat color, a drop of glass slides from button to button and row to row, stretching into each one’s shape, with a soft light inside that follows your cursor. It squeezes a little when you click. It’s one small piece of glass, so it stays smooth, and Lite mode keeps the plain hover'],
  ],
  '1.32.2': [
    ['Liquid Glass look: Home’s album cover and the now-playing glass card sit side by side now, so they no longer overlap and the cover no longer shows a doubled copy inside the card'],
  ],
  '1.32.1': [
    ['Liquid Glass look: smooth again. The glass was working out the bend of everything behind it on every frame, which made scrolling and the player choppy. Now the bend on Home’s now-playing card is drawn once and scrolls with the page, and the sidebar, player and buttons are lighter glass that no longer bend what’s under them'],
  ],
  '1.32.0': [
    ['New look: Liquid Glass (palette button → Look). The whole app turns into thick, clear glass floating over a soft wash of the album you’re playing. The glass really bends what’s behind it: the album art warps and splits into color at the edges of the now-playing card, and songs and covers scrolling under the sidebar and the floating player bend as they pass. Four color sets: Clear, Frost (light), Aurora and Rose'],
    ['The Cinema look and the old Liquid Glass theme have made way for it. If you used either one, Amplite switches you to the new look automatically'],
    ['Light on purpose: nothing in the glass moves by itself, so it costs nothing while you just listen. Lite mode turns the see-through effects off and keeps the look'],
  ],
  '1.31.1': [
    ['Blends, Spotify’s made-for-you mixes and other people’s playlists now show their songs. Spotify won’t list them to apps like Amplite, so Amplite reads them from Spotify’s public player instead, then fills in the album covers. Click any song to play from there'],
    ['Make a playlist: typing a vibe now also finds songs in other people’s playlists, which Spotify had stopped listing to Amplite'],
  ],
  '1.31.0': [
    ['Make a playlist no longer needs an AI model. Pick a few artists, type a vibe like “grungy shoegaze”, or both, and Amplite builds the playlist from their top songs and songs by similar artists, straight from Spotify. The Ollama way is still there as an option'],
    ['More songs: open one of your playlists and press More songs to top it up, for example to 100, with songs in the same style. It never adds a song that’s already in it'],
    ['When an update has downloaded, the tray card now shows Restart to update, so you can switch to the new version without hunting for Quit'],
  ],
  '1.30.3': [
    ['Playlist covers: after you press Use as cover, Amplite checks that Spotify really changed it. Spotify keeps its own cover on some playlists (like ones its AI made) even though it accepts the picture, and Amplite now tells you when that happens instead of showing a cover that isn’t there'],
  ],
  '1.30.2': [
    ['Fixed: Make a playlist works with “thinking” models like Qwen3. Amplite now turns their thinking off for playlists, which is much faster, and reads their answer even when it comes back in a slightly different shape'],
  ],
  '1.30.1': [
    ['Fixed: playlists you make somewhere else (your phone, the Spotify app, another app) now show up in Amplite when you come back to it. Before, Amplite kept the list it had when it started, and since it closes to the tray, new playlists could stay missing until you fully quit it'],
  ],
  '1.30.0': [
    ['Three new looks that change how the whole app feels (palette button → Look): Vinyl, a turntable where your song spins on a record and the arm drops when you press play; Halo, clean and bright, with your song in a ring of light that fills as it plays and a floating player; Cinema, widescreen, with your song playing like a film and the lyrics shown as subtitles. Each one dresses the Mini Amp to match'],
    ['Two new themes (palette button → Theme): Liquid Glass, frosted see-through panels floating over a soft wash of the album you’re playing; and Neon Drive, an 80s night drive with a neon sunset and a glowing grid. The Mini Amp matches both'],
    ['Lighter: when Amplite is minimized or in the tray it lets go of the album covers it was holding in memory (they come back instantly when you open it), and the tray card frees itself a few minutes after you close it'],
    ['Lighter: the soft album-art background in the Nocturne look now uses a tiny pre-blurred copy of the cover, so it takes much less memory and draws faster'],
    ['Faster start: Amplite no longer waits for the copy-protection module or the shortcut check before showing its window'],
  ],
  '1.29.1': [
    ['Discord: your status under your name now shows the song you’re playing instead of just “Amplite”, like Spotify does'],
  ],
  '1.29.0': [
    ['Looks trimmed to the six you use: Amplite, Nocturne, Mosaic, Spotlight, Wall and Rewind. If you were on one that was removed, Amplite switches you back to the standard look'],
    ['Lighter: the looks code is less than half its old size, and when Amplite is in the background (say, while you game) its looping animations pause so it isn’t redrawing behind other apps'],
    ['Smoother Nocturne: the waveform looks the same but takes far less work to animate'],
  ],
  '1.28.0': [
    ['Polish: when the song changes, the title and artist slide in and the cover crossfades instead of jumping'],
    ['Polish: buttons, cards and menu items give a little press feedback, album covers lift slightly on hover, and slider knobs grow in smoothly'],
    ['Polish: album, playlist and artist pictures ease in when a page opens'],
  ],
  '1.27.6': [
    ['Taskbar: Amplite now repairs an older pinned icon so it and the running app share one taskbar button again (takes effect after your next sign-in). If you still see two, unpin the old icon and pin the running one'],
  ],
  '1.27.5': [
    ['Fixed: when Amplite started with Windows, it showed up as a second taskbar button instead of on your pinned one'],
  ],
  '1.27.4': [
    ['Artist releases load faster (two groups at a time)'],
  ],
  '1.27.3': [
    ['Fixed: an artist’s discography and latest release could come up empty. Releases now load one group at a time and retry if Spotify hiccups, and if they still can’t load you get a “Try again” link instead of an empty page'],
  ],
  '1.27.2': [
    ['Artist pages open much faster and fill in smoothly: the header shows right away, songs and releases fade in as they arrive, pages start loading when you hover an artist, and going back to one is instant'],
    ['Artist pages show monthly listeners and followers'],
    ['Fixed: picking a song (for example on an artist page) sometimes played the previous song instead. Amplite now checks what actually started and corrects it'],
  ],
  '1.27.1': [
    ['Smoother looks: Nocturne, Spotlight, Wall and Orbit no longer redo a live blur behind their panels on every frame (the background is already blurred, so they look the same), and spinning records, reels and orbits now run on the graphics card'],
  ],
  '1.27.0': [
    ['Four new looks (palette button → Looks): Wall, a wall of your album covers where the one playing lights up; Orbit, where the songs coming up circle the one playing and a ring fills as it plays; Rewind, your day on a timeline with what you played, what’s on now and what’s next; and Mixtape, a cassette whose reels spin while it plays, with a handwritten tracklist. Each has four color options'],
    ['Taskbar: hovering Amplite on the taskbar now shows a like button next to previous, play and next'],
  ],
  '1.26.12': [
    ['Tray card: clicking the tray icon while the card is open now closes it instead of making it flash closed and open again, and fast clicks or double-clicks no longer make it flicker'],
  ],
  '1.26.11': [
    ['Smooth volume: when Amplite is the player, the volume slider now changes the sound right inside Amplite’s audio engine, so it follows your mouse instantly instead of stepping as each change goes through Spotify'],
  ],
  '1.26.10': [
    ['Volume changes live as you drag the slider (in the player bar and the tray card) instead of waiting until you let go'],
  ],
  '1.26.9': [
    ['On the see-through looks (Spotlight, Nocturne, Room), the “Your playlists” header turns frosted when you scroll, so playlist names don’t show through it'],
  ],
  '1.26.8': [
    ['Blends show up in your playlists. Spotify hides Blends, Daylists and made-for-you mixes from apps, so Amplite now remembers any you play (from Amplite, Spotify or your phone), and Playlists has an “Add a Blend” button: paste the Blend’s share link and it appears in the sidebar and under “Blends & Spotify mixes”, ready to play'],
  ],
  '1.26.7': [
    ['New tray card: clicking or right-clicking the Amplite icon in the system tray opens a card in your look’s colors and fonts, with the cover, a seek bar, shuffle, repeat, like, volume, and shortcuts to Mini amp, desktop lyrics and Settings. It replaces the plain Windows menu'],
  ],
  '1.26.6': [
    ['Shuffle and repeat work everywhere now. When Spotify refuses them (“Restriction violated”), Amplite shuffles what’s coming up and repeats the song itself, without stopping the music'],
  ],
  '1.26.5': [
    ['Scrollbars blend into every look and theme: slim, see-through and tinted by the look’s colors, with no grey Windows arrows'],
    ['The “Your playlists” header in the sidebar no longer shows a solid band in the see-through looks'],
  ],
  '1.26.4': [
    ['Smoother song changes in the looks: Spotlight’s covers glide along the carousel, the album-color background crossfades, and the song name and cover fade in instead of snapping'],
  ],
  '1.26.3': [
    ['Listening Room’s shelf now shows your queue, face out. Click a record to jump to it'],
    ['Spotlight always shows the songs before and after this one, and Coming up refreshes as you add songs'],
    ['Nocturne drops the rotation row; its Up next column has your queue'],
  ],
  '1.26.2': [
    ['Spotlight’s Coming up list lines up neatly'],
  ],
  '1.26.1': [
    ['The looks now match their designs much more closely: live song progress and lyrics, Up Next, Spotlight’s cover carousel, Nocturne’s waveform and rotation, Crate’s up-next side and record spines you can pull, Listening Room’s face-out shelf, Headliner’s set times, Mosaic’s Up Next tile, Signal’s week chart and Made for you blocks, and Daily Spin’s classifieds'],
    ['Shuffle, like and Keep the music going right in each look’s Home section, and stronger album colors in Spotlight'],
  ],
  '1.26.0': [
    ['New: Looks. Ten whole new designs for Amplite, plus the classic look: Signal, Crate, Nocturne, Marquee, Pulse, Headliner, The Daily Spin, Listening Room, Mosaic and Spotlight. Open the palette button at the top to switch'],
    ['Each look has its own fonts, sidebar, player and a special Home section (a festival poster of your month, a newspaper front page, a spinning turntable…)'],
    ['Every look comes in four color palettes, and your custom accent color works on all of them. Pick any theme to go back to the classic look'],
  ],
  '1.25.0': [
    ['Wrapped is redesigned: big pictures beside the words, your month-by-month listening, your top 5 with how far ahead #1 was, faces of the artists new to you, a pause button (P), and a cleaner summary card'],
    ['Every picture in Wrapped now shows, including songs and artists from your imported Last.fm history (no more grey stars). They’re found on Spotify and remembered'],
    ['New Playlists page in the sidebar: all your playlists in a big grid, with Made by you / Followed / Collaborative, a filter, and sort by name, most songs or owner'],
  ],
  '1.24.1': [
    ['The back and forward buttons on your mouse now go back and forward in Amplite (Alt+Left / Alt+Right work too). Back also closes full screen, Settings or a dialog first'],
  ],
  '1.24.0': [
    ['Stats, Timeline and Wrapped open several times faster with a long history, and Amplite uses less memory'],
    ['Amplite checks Spotify half as often while its own engine is playing (the engine says when a song changes)'],
    ['The sidebar is grouped and tighter, and you can hide items you don’t use (right-click one, or Settings → General → Sidebar)'],
    ['Back and Forward take you to the same spot on the page'],
    ['A clear outline shows where you are when using the keyboard'],
  ],
  '1.23.0': [
    ['Amplite Wrapped: your year as a story, with a top 50 playlist and slides you can share', 'wrapped'],
    ['Friends: what your Last.fm friends are playing, and how your taste compares', 'friends:'],
    ['Stats: your day (mornings vs late nights), skips, albums you play all the way through, a genre map and year vs year', 'stats:'],
    ['Mini amp “Album art” skin that takes its colors from the cover (Settings → Mini Amp)'],
    ['Click the tray icon for quick controls without opening Amplite (double-click opens it)'],
    ['Drag songs, albums, playlists and artists into Discord or a chat to share their link'],
    ['Settings → About → Save diagnostics: one file with everything needed to sort out a problem'],
  ],
  '1.22.0': [
    ['Timeline: every month of your listening, “on this day”, and a full Last.fm import', 'timeline:'],
    ['Playlist health: finds songs that won’t play and duplicates, and fixes them', 'health:'],
    ['Themes: “From album art”, a theme maker, and day and night themes'],
  ],
};
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
export function notesSince(seen, cur) {
  return Object.keys(NOTES).filter(v => (!seen || cmp(v, seen) > 0) && cmp(v, cur) <= 0).sort((a, b) => cmp(b, a));
}
export function showNotes(ctx, versions, cur) {
  if (!versions.length) return;
  document.getElementById('wnCard')?.remove();
  const el = document.createElement('div'); el.id = 'wnCard'; el.className = 'wn'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<header><div><small>Updated to ${ctx.esc(cur)}</small><h3>What’s new in Amplite</h3></div><button class="icon-btn" data-wn="close" title="Close">${ctx.svg('x')}</button></header>
    <div class="wn-body">${versions.map((v, i) => `${versions.length > 1 ? `<h4>${ctx.esc(v)}</h4>` : ''}<ul>${NOTES[v].map(([t, go]) => `<li>${go ? `<a data-wn-go="${ctx.esc(go)}">${ctx.esc(t)}</a>` : ctx.esc(t)}</li>`).join('')}</ul>`).join('')}</div>
    <footer><button class="btn primary" data-wn="close">Got it</button></footer>`;
  document.body.append(el);
  requestAnimationFrame(() => { el.classList.add('show'); roll(el.querySelectorAll('header small')); }); // the version number rolls up
  const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 250); };
  el.onclick = e => {
    if (e.target.closest('[data-wn="close"]')) return close();
    const g = e.target.closest('[data-wn-go]'); if (!g) return;
    close(); const to = g.dataset.wnGo;
    if (to === 'wrapped') ctx.openWrapped(); else { const [n, a] = to.split(':'); ctx.navigate(n, a || ''); }
  };
}
