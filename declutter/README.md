# Declutter

**Vibecoded by [Randompsn](https://randompsn.github.io/).** Source: [github.com/randompsn/Vibecoded-Browser-Extensions](https://github.com/randompsn/Vibecoded-Browser-Extensions)


One extension for X, YouTube, Instagram, Facebook, Reddit, Bluesky, LinkedIn, TikTok, Twitch, Pinterest, Netflix, Bilibili, Google Search, Gmail, Hacker News, Tumblr, Lofter, AO3 (Archive of Our Own), Discord, Amazon, eBay, Temu, Weee / MásGusto, Etsy, Walmart, Target and AliExpress. It replaces the separate Social, Amazon, Temu, Weee and Discord Declutter extensions.

It also replaces your new tab page with a dashboard of the apps you choose (`dashboard/`), embedded where a site allows it or shown as links, and can open one app, such as the Essay Editor, on every new tab. Open the dashboard itself from the popup's "New tab dashboard" link. This replaces the separate App Dashboard extension.

## Switches

Click the toolbar icon. Sites are sorted by what they are for (`SD_CATEGORIES` in `sites.js`), and on a site Declutter works on, the popup goes straight to that site's section. Each site has its own section:

- **The switch beside a site's name** turns everything on that site on or off.
- **The switches inside a section** turn single changes on or off.
- **Lofter's section** also holds the hidden tags, users and presets. Each preset's tags can be edited under 编辑标签 (恢复默认 puts it back). Use 导出 / 导入… there to back them up or move them.
- **AO3's section** holds its hidden tags and authors, its own on/off switches for the same presets, and tag display names (`Original tag => Shown as`).

Open pages of a site reload when you flip one of its switches. The social sites, Google, Netflix and most of X and YouTube update without a reload.

## Layout

| Path | What it is |
| --- | --- |
| `sites.js` | Every site: where it runs, its switches, and which files belong to each switch. Change labels or add a switch here. |
| `settings.js` | Loaded first on every site. Tells the other scripts which switches are off (`sdOn('key')`, `<html data-sd-off>`). |
| `background.js` | Loads only the files whose switches are on (`chrome.scripting.registerContentScripts`). Also fetches tags for Lofter's grid tiles. |
| `dev-reload.js` | When loaded with "Load unpacked", the extension reloads itself within about 30 seconds of a file changing, then refreshes the open tabs of these sites. |
| `popup.html` / `popup.js` | The switches. |
| `lists.html` / `lists.js` | Export and import of Lofter's lists. |
| `<site>/base.css` | Always loaded while the site is on. |
| `<site>/<name>.css` | One file per switch. Edit the sizes in each `base.css` `:root`. |

Settings live in `chrome.storage.local`:

- `sdOff` holds the keys that are switched off.
- `ldBlockTags`, `ldBlockUsers` and `ldPresets` hold Lofter's lists; `ldPresetTags` your edited presets (used by Lofter and AO3).
- `ao3BlockTags`, `ao3BlockUsers`, `ao3Presets` and `ao3TagAliases` hold AO3's lists; `ao3Home` / `ao3HomeCustom` where AO3's home page goes.
- `sdxHide`, `sdxBlur` and `sdxShow` hold the tags and users list shared by Lofter, Tumblr and AO3 (`common/tagrules.js`), `sdTagAliases` their display names and `sdxMediaOnly` the pictures-only blur; `ldMode` / `ao3Mode` say whether each site's own lists hide or blur.
- `ao3Filters`, `ao3Read` and `ao3ReaderPrefs` hold AO3's filters, read works and reader settings; `ytMinMinutes`, `rdMinScoreValue`, `discordServerNames` and `discordVisits` the settings under those switches.

## Back up, restore, reset

The popup's footer opens a page that saves every setting (switches, Lofter lists, dashboard apps) to a file, loads one back, or turns every switch back on.

## Pause (after ScreenZen)

The popup's "Pause ↗" link opens its settings. For each site you add:

- a wait before a visit can start, longer with each visit that day, with a breathing guide and a question ("Is this important?");
- visits that last a set number of minutes, with a warning before the end, after which the pause comes back;
- an optional break between visits, daily limits on visits and minutes (block the site, or only make the wait much longer), and blocked times by day of the week;
- a settings lock: changes need a countdown first;
- a streak of days within your limits, and the last 7 days of visits and minutes.

Sites outside Declutter's own list ask for the browser's permission when added.


## 2.26.0

- The popup opens on the settings of the site you're on: its section is open, marked "This page" and scrolled into view. It isn't kept open for next time.
- Sites in the popup are sorted by what they are for: social media, video, forums and chat, blogs and fan works, search and email, shopping, food and groceries, rides.

## 2.25.1

- Tumblr: with reblogs hidden, the dashboard no longer stops or comes up empty when nearly everything on it is a reblog. It keeps reading (up to 100 pages at a time) until it has an original post to show, and tries again when a page fails to load.
- Tumblr: your own reblogs stay on your own blog page. Hiding reblogs on the dashboard, or reblogs without a comment, no longer hides them there; the corner button on your own blog has its own setting.

## 2.25.0

- Tumblr and Lofter: "post only" mode (a switch on each, off at first). You can write, post, draft, queue and edit on your own blog(s) and see them, but not anyone else's posts: the dashboard, Explore / 发现, tags, search, likes, reblogging, other people's blogs, and any page it doesn't know go to your blog or the new-post page (a choice under the switch). On Tumblr, reblogs are hidden on your own blogs too. Pages are let through by an allowlist (tumblr/postonly.js, lofter/postonly.js).

## 2.24.0

- Tumblr: hide the "new posts" button on the dashboard and the unread count on Home in the menu, and the "(5)" count in the tab title (switch "Hide the \"new posts\" button…", on).

## 2.23.1

- Amazon: rounded prices stay rounded. Amazon redraws prices inside the same price box after a page loads (and when you pick another size or colour); the box was remembered as done, so the redrawn price showed unrounded. Now a box is done only while the rounded price is still on screen, and a newly drawn price is read again before rounding.

## 2.23.0

- Tumblr: wide dashboard (switch, on). The right column goes; posts take its room (900 px, or the width set under the switch), so text runs wider and posts get shorter, while picture rows keep their old width. A search box without the "Search Tumblr" prompt sits above the menu on the left: Enter searches, "#tag" opens the tag.

## 2.22.0 (speed)

- One shared watcher per page (`common/watch.js`) instead of a separate one in each script: changes are collected and handled when the browser is idle, each script runs at most every few hundred ms and only looks at what was added, and nothing runs while a tab is in the background. Used by the shared engine (every site), AO3, Tumblr's tag rules, YouTube / Reddit / X / Discord extras and the shopping-site urgency check.
- AO3 and Tumblr: a work or post is checked again only when something changed (a list, a switch, hidden tags arriving), not on every change to the page.
- Lofter: the repost and long-post checks read the page's layout once per post instead of on every change.
- Shopping sites: the urgency check reads only new parts of the page, and matches each notice on its own text.
- Scripts whose switch is off, or whose setting is empty, do no work.
- Tumblr: a dashboard page fills with up to 8 original posts or for at most 5 seconds.

## 2.21.0

- Tumblr: while reblogs are hidden with the corner button, the dashboard doesn't load them at all. Each page Tumblr asks for comes back without reblogs, and further pages are fetched until it holds about 10 original posts, so a page is no longer nearly blank (tumblr/feed.js, switch "While reblogs are hidden… don't load them at all").

## 2.20.0

- Lofter, Tumblr, AO3: right-click a tag or a user's link → Declutter → censor, blur, always show, or show the tag as another name. Blurred posts say why (your list or a preset). "Blur only pictures and videos" keeps the text readable. An "N hidden · show" pill brings hidden posts back for a look, and the toolbar icon shows how many are hidden. Tag display names work on all three sites.
- AO3: hide works by length, unfinished, not updated for N months, crossovers (more than N fandoms) or already read; "✓ read" marks (works you open, and your AO3 history once a day); reader mode with your font, size, width and spacing; Sort and Filter remembered per tag.
- Tumblr: hide reblogs that add no comment, polls and asks (off at first); posts seen in the last 3 days are dimmed with a "Seen before" note.
- Lofter: hide posts whose text has your blocked words; 只看原创 hides reposts; very long posts fold to 展开全文.
- YouTube: hide videos shorter than N minutes; channels open on Videos. Reddit: hide posts below a score. X: hide quote-posts. Discord: hide servers by name, or ones you haven't opened in 30 days (mentions always show).
- Shopping sites: hide urgency ("only N left", countdowns, "N bought / viewing") and "bought together" boxes.
- Pause: separate weekend limits, and a "This week" report against the week before.
- A switch can carry its own setting in the popup (sites.js `input`).

## 2.19.1

- AO3: warnings and additional tags that your AO3 settings hide are now checked too (asked from AO3 in the background, kept a week, still hidden on the page); a work page waits up to 5 seconds for them.
- AO3 dark mode: the labels inside the rating / warning squares no longer show through, and creators' work skins keep their colours. No × after the page's own tag in its heading.
- Tumblr: censored posts on tag and search pages no longer leave a gap.

## 2.19.0

- Tags and users (Lofter, Tumblr, AO3): one list where each tag or @user is censored, blurred (click to show) or always shown; always show wins over presets and each site's lists. Lofter's and AO3's own lists can blur instead of hide.
- AO3: the home page can open your dashboard, bookmarks, subscriptions, history, Marked for later, works, inbox or another page.

## 2.18.0

- AO3: hide works by tag or author (with the Lofter presets), × after tags and Hide author, a cover on work pages with a hidden tag, tag display names and an option to drop the (Fandom) part of every tag, folded long tag lists, hidden counts, comments, announcements and footer, smaller listings and dark mode.
- Lofter: the presets' tags can be edited in the popup.

## 2.8.0

- YouTube: the clean-ups that used to be always on (ads, hover previews, Mixes, topic chips, search shelves, info panels, extra buttons, player buttons, left-menu extras, badges, the notification count, animations) are now switches, plus new ones to hide the description and the Share / Save buttons.
- Instagram: hide comments, play videos only on click, hide the Reels / Tagged profile tabs and the footer.
- Reddit: hide pictures and videos in post lists, NSFW posts, spoiler posts, avatars, flair and Join buttons.
- TikTok: hide related videos, profile tabs, Upload / Short drama / Get Coins, the sound line, caption hashtags and logged-out sign-up prompts.
- Facebook: hide comments, the "What's on your mind?" box, memories, the left and right columns and the header tabs.
- New shopping sites: Etsy, Walmart, Target and AliExpress (sponsored results, badges, was-prices, recommendations, grayscale and site extras), sharing shop/engine.js. MásGusto uses the Weee switches.
- New switches that change how a site behaves start off.

## 2.9.0

- The popup sorts each site's switches into groups (Feeds, Video page, Comments, Navigation, Appearance, …).
- YouTube gets the rest of UnTrap's options: Home can open Watch Later or You; hide the home feed, keep only its first row, hide its extra rows, stop infinite scrolling; hide the whole sidebar, turn autoplay off on its own, open chapters, hide the title, channel row or the whole button row; separate end-screen suggestion and card switches; comment teaser, replies, usernames, pictures and the count; upload dates; lowercase titles; Subscriptions, the channel list, the You section and help links in the left menu; the whole top bar, the logo or its link, the search box; and blocked words and channels (lists in the popup).

## 2.10.0

- YouTube-style switches on every other site where they fit (all start off, except the block lists, which do nothing until you add words): blocked words and accounts, no infinite scrolling, videos play only when clicked, blur pictures, hide dates, lowercase titles, commenters' names / pictures and replies, the whole top bar, the logo or its link, the search box, and grayscale / no animations where a site didn't have them.
- One list of blocked words and one of blocked accounts at the top of the popup, shared by every site (YouTube uses them too, on top of its own lists). Code: common/engine.js with selectors in common/<site>.js and rules in common/<site>.css.

## 2.11.0

- Delivery and ride sites: Uber Eats, DoorDash, Grubhub / Seamless, Instacart, Uber (m.uber.com) and Lyft (ride.lyft.com). Switches hide sponsored stores and items, offers and promo banners, membership upsells (Uber One, DashPass, Lyft Pink, Grubhub+, Instacart+), recommendation rows, "#1 most liked" labels, ratings, "was" prices, and on Uber the Uber Eats cross-promotions; plus blocked words, no infinite scrolling, a logo that doesn't open the feed, grayscale and no animations. They share shop/engine.js (which now also knows promotions, upsells and ratings) and common/engine.js.

## 2.12.0

- Price rounding on every shopping and delivery site: prices go up to the next $0.25 and a small ≈ tag shows the real price on hover. Cart and checkout pages, crossed-out and "reg" prices, and discounts ("$5 off", "Save $3") keep their exact numbers. Each site has its own Prices switch.
- Works with prices split over several elements: Etsy (`$` and the number apart), AliExpress (`$` `7` `.` `15` beside a hidden full copy), Walmart and Amazon superscript cents. Sale prices next to a "reg" price are rounded again (Target).
- eBay item pages: eBay now draws Similar Items, Inspired by your recent views and Explore related items inside closed shadow roots, one of which sat on top of the item description and hid it. Declutter finds those rows by their headings, moves the description back out and hides the rows.
- eBay, Amazon and Weee keep the cents when they round ($22.00, not $22).

## 2.13.0

- Amazon home: the 2026 "dashboard" home page (hero, deal windows, card rows) is emptied by "Empty home page", leaving the search bar.
- Amazon layering: the Account menu, search suggestions and other top-bar menus now always sit above the page (the home cards and carousel arrows used to cover them), and the half-page dim cover is gone. Hiding Rufus no longer leaves a 420px blank strip on the left of every page.
- New Amazon switch "Prime pages open the End membership page instead": /prime, /amazonprime and the Prime sign-up pages go to amazon.com/mc/pipelines/cancellation. Nothing is clicked there; you decide.
- "No infinite scrolling" (Temu and the other sites that use it) no longer hides what a "See more" / "Load more" / "Show more" button loads when you click it. Only pages that load on their own are stopped.

## 2.14.0

- New Tumblr switch "Stack several reblogs in a row from one blog under the first one": on the dashboard, tag pages and search, when one blog reblogs several posts back to back, only the first shows, with a "Show N more reblogs from blog" button under it. Ads and suggestions hidden between them don't break the stack; an original post does. Blog pages and single posts are left alone.
- New Tumblr switch "Button in the corner to hide or show all reblogs": a small button at the bottom left ("Reblogs shown · hide") hides every reblog on the dashboard, blog pages, tags and search with one click, and brings them back with another. Tumblr remembers your choice in this browser. A single post opened on its own always shows.

## 2.15.0

X fixes:
- Opened posts were blank: the check that hides "· 1.2M Views" beside the date could climb past the post and hide all of X. It now stays inside the date row, and nothing Declutter tags on X may hold the page itself.
- Big slowdown: with the home timeline hidden, X kept filling the (now height-less) list with more and more posts, over a thousand in a minute. The timeline is now kept in the page out of sight and cut short, so X loads one screen and stops. Same for the Explore and Trending lists.
- No infinite scrolling on X: posts vanished after scrolling down and back up (X rebuilds them as you scroll), and only the handful of posts X had drawn counted as the first page. Posts are now known by their id and place in the list, and the feed is cut off at the end of the first page instead of hiding each later post, which also made X load for ever.
- "Discover more" under an opened post is cut off the same way, at the heading's current place (replies loading above it no longer get hidden).
- "Who to follow" no longer swallows posts that hadn't been drawn yet, and a Premium promo inside a real post no longer hides the post.
- The "What's happening?" box now goes with its toolbar (the icon row and Post button stayed).
- Grayscale on X: post text links turn the text's colour instead of a filter on every post, names lose their filter, and an always-on "no transitions" rule is gone (the No animations switch still does it). Fewer repeated checks while scrolling.

## 2.16.0

- X: new switches "Smaller posts" (posts at 85%) and "Smaller pictures, videos and link cards in posts" (65%), both on.
- X: Grayscale no longer turns pictures gray: the photo viewer, search suggestions and other boxes holding pictures are left in colour.
- X: counts under a picture in the photo viewer are hidden too (Hide counts).
- X: "Hide the Post button in the left sidebar" (renamed so it's easier to find) is switched on once by this update. Switch it off in the popup and it stays off.

## 2.17.0

- Discord, new "New servers" switches (all on): the first time you open a server you've just joined, Declutter mutes every channel category ("Until I turn it back on"), collapses them, and in community servers unfollows the channels in Browse Channels and turns "Show All Channels" off. It uses Discord's own menus, once per server, and shows a short note when done. Servers you were already in are never touched: the first run only learns your server list (opening each closed folder for a moment), and servers found inside folders are only learned.
