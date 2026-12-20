/* Declutter - sites.js
 *
 * Every site this extension works on, its switches, and the files it loads
 * there. Read by background.js (which loads the files of the switches that
 * are on), popup.js (which draws the switches) and dev-reload.js.
 *
 * A site:
 *   id, title, matches          where it runs
 *   features                    the switches, in popup order:
 *     key     name stored in chrome.storage.local sdOff when switched off
 *     label   text in the popup
 *     files   files that belong to this switch only: loaded when it's on
 *     live    true when the page follows the switch without reloading
 *     input   optional setting drawn under the switch:
 *             { key, type: 'number' | 'lines' | 'select', label, min, step,
 *               options: [[value, label], …] } (chrome.storage.local)
 *             (the page reads <html data-sd-off>); otherwise open pages of
 *             the site reload when the switch changes
 *   scripts                     like a manifest's content_scripts entries;
 *                               a file listed under a switch is left out
 *                               while that switch is off
 *
 * The site itself has a switch too: its id in sdOff turns all of it off.
 * SD_CATEGORIES (below the sites) sorts the sites in the popup by what they
 * are for. Add a new site's id there too; one left out is listed under Other.
 * settings.js is loaded first on every site: background.js puts it at the
 * start of the site's first document_start entry.
 */
'use strict';

self.SD_SITES = [
  {
    id: 'x',
    title: 'X',
    matches: ['https://x.com/*', 'https://twitter.com/*'],
    features: [
      { key: 'xHome', group: 'Feeds', label: 'Hide the home timeline (For you / Following)', live: true },
      { key: 'xReposts', group: 'Posts and videos', label: 'Hide reposts', live: true },
      { key: 'xMetrics', group: 'Counts and badges', label: 'Hide counts (replies, reposts, likes, views, followers)', live: true },
      { key: 'xSidebar', group: 'Navigation', label: 'Hide trends, Who to follow and Premium (keeps search)', live: true },
      { key: 'xComposer', group: 'Feeds', label: 'Hide the "What\'s happening?" box and timeline settings on Home', live: true },
      { key: 'xAvatars', group: 'Posts and videos', label: 'Hide profile pictures beside posts', live: true },
      { key: 'xMedia', group: 'Posts and videos', label: 'Hide images, videos and link cards in posts', live: true },
      { key: 'xActions', group: 'Posts and videos', label: 'Hide the reply / repost / like row under posts', live: true },
      { key: 'xNavHome', group: 'Navigation', label: 'Hide Home', live: true },
      { key: 'xNavNotifs', group: 'Navigation', label: 'Hide Notifications', live: true },
      { key: 'xNavPost', group: 'Navigation', label: 'Hide the Post button in the left sidebar', live: true },
      { key: 'xNavChat', group: 'Navigation', label: 'Hide Chat, Calls and the chat bubble', live: true },
      { key: 'xNavMore', group: 'Navigation', label: 'Hide History, Profile and More', live: true },
      { key: 'xGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'xBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'xNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'xAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'xBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'xDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'xLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'xLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'xSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'xAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'xSmallPosts', group: 'Appearance', label: 'Smaller posts', live: true },
      { key: 'xSmallMedia', group: 'Appearance', label: 'Smaller pictures, videos and link cards in posts', live: true },
      { key: 'xQuotes', group: 'Posts and videos', label: 'Hide quote-posts', live: true }
    ],
    scripts: [
      { css: ['x/content.css'], js: ['x/content.js'], runAt: 'document_start' },
      { css: ['common/x.css'], js: ['common/watch.js', 'common/engine.js', 'common/x.js'], runAt: 'document_idle' },
      { css: ['x/extras.css'], js: ['common/watch.js', 'x/extras.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'youtube',
    title: 'YouTube',
    matches: ['https://www.youtube.com/*'],
    features: [
      { key: 'ytHome', group: 'Home and feeds', label: 'Home opens Subscriptions' },
      { key: 'ytHomeWatchLater', group: 'Home and feeds', label: 'Home opens Watch Later instead of Subscriptions' },
      { key: 'ytHomeYou', group: 'Home and feeds', label: 'Home opens You (your library) instead of Subscriptions' },
      { key: 'ytHomeFeed', group: 'Home and feeds', label: 'Hide the home feed (when Home isn\'t redirected)', live: true },
      { key: 'ytHomeFirstRow', group: 'Home and feeds', label: 'Show only the first row on Home', live: true },
      { key: 'ytHomeShelves', group: 'Home and feeds', label: 'Hide extra rows on Home (Shorts, Trending, news)', live: true },
      { key: 'ytChips', group: 'Home and feeds', label: 'Hide the topic chips and channel posts', live: true },
      { key: 'ytPerRow', group: 'Home and feeds', label: 'Home and Subscriptions: five videos per row', live: true },
      { key: 'ytNoInfinite', group: 'Home and feeds', label: 'No infinite scrolling on Home, Subscriptions and search', live: true },
      { key: 'ytShorts', group: 'Home and feeds', label: 'No Shorts (Shorts links open as normal videos)' },
      { key: 'ytWatched', group: 'Home and feeds', label: 'Hide videos you have watched', live: true },
      { key: 'ytLive', group: 'Home and feeds', label: 'Hide live streams, upcoming streams and Premieres', live: true },
      { key: 'ytMixes', group: 'Home and feeds', label: 'Hide mixes and playlists in feeds', live: true },
      { key: 'ytRadio', group: 'Home and feeds', label: 'Hide Mixes (endless auto-playlists)', live: true },
      { key: 'ytThumbs', group: 'Thumbnails and titles', label: 'Hide thumbnails and channel pictures', live: true },
      { key: 'ytBlur', group: 'Thumbnails and titles', label: 'Blur thumbnails', live: true },
      { key: 'ytPreviews', group: 'Thumbnails and titles', label: 'Stop previews that play when you point at a video', live: true },
      { key: 'ytLowercase', group: 'Thumbnails and titles', label: 'Lowercase video titles', live: true },
      { key: 'ytBlockList', group: 'Thumbnails and titles', label: 'Hide videos with your blocked words or channels (list below)', live: true },
      { key: 'ytSidebar', group: 'Video page', label: 'Hide the whole sidebar and centre the video', live: true },
      { key: 'ytRelated', group: 'Video page', label: 'Hide related videos beside the video (also end screens and autoplay)', live: true },
      { key: 'ytAutoplay', group: 'Video page', label: 'Turn autoplay off (related videos can stay)', live: true },
      { key: 'ytChapters', group: 'Video page', label: 'Open chapters beside the video', live: true },
      { key: 'ytTheater', group: 'Video page', label: 'Open videos in theater mode', live: true },
      { key: 'ytTitle', group: 'Video page', label: 'Hide the video title', live: true },
      { key: 'ytOwner', group: 'Video page', label: 'Hide the channel row (name and Subscribe)', live: true },
      { key: 'ytActions', group: 'Video page', label: 'Hide the whole Like / Share / Save row', live: true },
      { key: 'ytShareSave', group: 'Video page', label: 'Hide Share and Save buttons', live: true },
      { key: 'ytExtraButtons', group: 'Video page', label: 'Hide Hype, Thanks, Clip and Download buttons', live: true },
      { key: 'ytJoin', group: 'Video page', label: 'Hide the Join button and subscriber count', live: true },
      { key: 'ytDescription', group: 'Video page', label: 'Hide the description', live: true },
      { key: 'ytInfoPanels', group: 'Video page', label: 'Hide info panels, topic cards and music / link blocks', live: true },
      { key: 'ytChat', group: 'Video page', label: 'Hide live chat', live: true },
      { key: 'ytEndScreen', group: 'Player', label: 'Hide end-screen suggestions', live: true },
      { key: 'ytEndCards', group: 'Player', label: 'Hide end-screen cards (channel, playlist, links)', live: true },
      { key: 'ytCards', group: 'Player', label: 'Hide info cards, the channel watermark and product overlays in the player', live: true },
      { key: 'ytPlayerButtons', group: 'Player', label: 'Hide next / previous, miniplayer, cast and the watermark', live: true },
      { key: 'ytComments', group: 'Comments', label: 'Hide comments', live: true },
      { key: 'ytCommentTeaser', group: 'Comments', label: 'Hide the comment teaser under the video', live: true },
      { key: 'ytReplies', group: 'Comments', label: 'Hide replies', live: true },
      { key: 'ytCommentNames', group: 'Comments', label: 'Hide usernames', live: true },
      { key: 'ytCommentAvatars', group: 'Comments', label: 'Hide profile pictures', live: true },
      { key: 'ytCommentCount', group: 'Comments', label: 'Hide the comment count', live: true },
      { key: 'ytSearchShelves', group: 'Search', label: 'Hide "People also watched", "For you" and other mixed-in shelves', live: true },
      { key: 'ytSearchBadges', group: 'Search', label: 'Hide chapter boxes and 4K / CC / New badges', live: true },
      { key: 'ytSuggest', group: 'Search', label: 'Hide search suggestions', live: true },
      { key: 'ytAds', group: 'Ads', label: 'Hide ads, promotions, merch and ticket shelves', live: true },
      { key: 'ytCounts', group: 'Counts and badges', label: 'Hide counts (views, likes, subscribers)', live: true },
      { key: 'ytDates', group: 'Counts and badges', label: 'Hide upload dates ("3 days ago")', live: true },
      { key: 'ytBadges', group: 'Counts and badges', label: 'Hide verified ticks and badges beside channel names', live: true },
      { key: 'ytBellCount', group: 'Counts and badges', label: 'Hide the notification count', live: true },
      { key: 'ytGuide', group: 'Left menu', label: 'Hide the left menu, its button and the logo', live: true },
      { key: 'ytGuideExtras', group: 'Left menu', label: 'Hide Explore, More from YouTube, Premium and the footer', live: true },
      { key: 'ytNavSubscriptions', group: 'Left menu', label: 'Hide Subscriptions', live: true },
      { key: 'ytNavChannels', group: 'Left menu', label: 'Hide the list of subscribed channels', live: true },
      { key: 'ytNavYou', group: 'Left menu', label: 'Hide the You section (History, Playlists, Watch later, Liked)', live: true },
      { key: 'ytNavHelp', group: 'Left menu', label: 'Hide Settings, Report history, Help and Feedback', live: true },
      { key: 'ytChannelExtras', group: 'Left menu', label: 'Hide the Store tab and Shorts shelf', live: true },
      { key: 'ytHeader', group: 'Top bar', label: 'Hide the whole top bar', live: true },
      { key: 'ytLogo', group: 'Top bar', label: 'Hide the logo', live: true },
      { key: 'ytLogoLink', group: 'Top bar', label: 'The logo doesn\'t open Home', live: true },
      { key: 'ytSearchBar', group: 'Top bar', label: 'Hide the search box', live: true },
      { key: 'ytTopbar', group: 'Top bar', label: 'Hide Create and voice search in the top bar', live: true },
      { key: 'ytNotifs', group: 'Top bar', label: 'Hide the notifications bell', live: true },
      { key: 'ytGray', group: 'Appearance', label: 'Grayscale interface (thumbnails stay in colour)', live: true },
      { key: 'ytAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'ytMinLength', group: 'Home and feeds', label: 'Hide videos shorter than the length below', live: true, input: { key: 'ytMinMinutes', type: 'number', label: 'Minutes', min: 0, step: 1 } },
      { key: 'ytChannelVideos', group: 'Home and feeds', label: 'Channels open on their Videos tab (newest first)', live: true }
    ],
    lists: 'youtube',
    scripts: [
      { css: ['youtube/content.css'], js: ['youtube/early.js', 'youtube/content.js'], runAt: 'document_start' },
      { css: ['youtube/extras.css'], js: ['common/watch.js', 'youtube/extras.js'], runAt: 'document_start' }
    ]
  },
  {
    id: 'instagram',
    title: 'Instagram',
    matches: ['https://www.instagram.com/*'],
    features: [
      { key: 'igFeed', group: 'Feeds', label: 'Hide the home feed (stories, messages and profiles stay)', live: true },
      { key: 'igStories', group: 'Feeds', label: 'Hide stories', live: true },
      { key: 'igExplore', group: 'Feeds', label: 'Hide Explore and Reels', live: true },
      { key: 'igAds', group: 'Ads and suggestions', label: 'Hide ads', live: true },
      { key: 'igSuggested', group: 'Ads and suggestions', label: 'Hide suggested accounts and posts', live: true },
      { key: 'igCounts', group: 'Counts and badges', label: 'Hide counts (likes, views, followers)', live: true },
      { key: 'igBadges', group: 'Counts and badges', label: 'Hide verified badges', live: true },
      { key: 'igNav', group: 'Navigation', label: 'Hide Threads, Meta AI, Notifications and Create', live: true },
      { key: 'igGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'igAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'igComments', group: 'Comments', label: 'Hide comments (captions stay)', live: true },
      { key: 'igAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'igProfileTabs', group: 'Profiles', label: 'Hide the Reels and Tagged tabs', live: true },
      { key: 'igFooter', group: 'Navigation', label: 'Hide the footer links', live: true },
      { key: 'igBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'igNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'igBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'igDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'igCommentNames', group: 'Comments', label: "Hide commenters' names", live: true },
      { key: 'igCommentAvatars', group: 'Comments', label: "Hide commenters' pictures", live: true },
      { key: 'igLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'igLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true }
    ],
    scripts: [
      { css: ['instagram/content.css'], js: ['instagram/content.js'], runAt: 'document_start' },
      { css: ['common/instagram.css'], js: ['common/watch.js', 'common/engine.js', 'common/instagram.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'reddit',
    title: 'Reddit',
    matches: ['https://www.reddit.com/*'],
    features: [
      { key: 'rdHome', group: 'Feeds', label: 'Hide Home, Popular, All and Explore feeds and their links', live: true },
      { key: 'rdAds', group: 'Ads and suggestions', label: 'Hide ads and promoted posts', live: true },
      { key: 'rdRecs', group: 'Ads and suggestions', label: 'Hide recommendations (Recent posts, Popular communities, trending searches)', live: true },
      { key: 'rdComments', group: 'Comments', label: 'Hide comments', live: true },
      { key: 'rdSubFeed', group: 'Feeds', label: 'Hide the post feed inside communities', live: true },
      { key: 'rdSubSidebar', group: 'Navigation', label: 'Hide community sidebars (about, rules, moderators, flair)', live: true },
      { key: 'rdCounts', group: 'Counts and badges', label: 'Hide counts (votes, comments, members)', live: true },
      { key: 'rdAwards', group: 'Counts and badges', label: 'Hide awards', live: true },
      { key: 'rdSidebar', group: 'Navigation', label: 'Left sidebar: hide Games, Reddit Pro, Topics and Resources', live: true },
      { key: 'rdLeftSidebar', group: 'Navigation', label: 'Hide the whole left sidebar', live: true },
      { key: 'rdHeader', group: 'Navigation', label: 'Hide Get App, Create post, notifications, Advertise and Premium', live: true },
      { key: 'rdChat', group: 'Navigation', label: 'Hide Chat', live: true },
      { key: 'rdGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'rdAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'rdMedia', group: 'Posts and videos', label: 'Hide pictures and videos in post lists (open a post to see them)', live: true },
      { key: 'rdNSFW', group: 'Posts and videos', label: 'Hide NSFW posts', live: true },
      { key: 'rdSpoilers', group: 'Posts and videos', label: 'Hide spoiler posts', live: true },
      { key: 'rdAvatars', group: 'Counts and badges', label: 'Hide community and user pictures', live: true },
      { key: 'rdFlair', group: 'Counts and badges', label: 'Hide post and user flair', live: true },
      { key: 'rdJoin', group: 'Posts and videos', label: 'Hide Join buttons', live: true },
      { key: 'rdBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'rdNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'rdAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'rdBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'rdDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'rdLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'rdCommentNames', group: 'Comments', label: "Hide commenters' names", live: true },
      { key: 'rdReplies', group: 'Comments', label: 'Hide replies', live: true },
      { key: 'rdTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'rdLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'rdLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'rdSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'rdMinScore', group: 'Posts and videos', label: 'Hide posts in feeds with a score below', live: true, input: { key: 'rdMinScoreValue', type: 'number', label: 'Score', min: 0, step: 10 } }
    ],
    scripts: [
      { css: ['reddit/content.css'], js: ['reddit/content.js'], runAt: 'document_start' },
      { css: ['common/reddit.css'], js: ['common/watch.js', 'common/engine.js', 'common/reddit.js'], runAt: 'document_idle' },
      { css: ['reddit/extras.css'], js: ['common/watch.js', 'reddit/extras.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'bluesky',
    title: 'Bluesky',
    matches: ['https://bsky.app/*'],
    features: [
      { key: 'bskyHome', group: 'Feeds', label: 'Hide the home timeline', live: true },
      { key: 'bskyDiscover', group: 'Feeds', label: 'Only the Following feed (no Discover or other feeds)', live: true },
      { key: 'bskyReposts', group: 'Posts and videos', label: 'Hide reposts', live: true },
      { key: 'bskyCounts', group: 'Counts and badges', label: 'Hide counts (replies, reposts, likes, followers)', live: true },
      { key: 'bskyBadges', group: 'Counts and badges', label: 'Hide verification badges', live: true },
      { key: 'bskySidebar', group: 'Navigation', label: 'Hide Trending and suggested feeds / accounts (keeps search)', live: true },
      { key: 'bskyNavChat', group: 'Navigation', label: 'Hide Chat', live: true },
      { key: 'bskyNavMore', group: 'Navigation', label: 'Hide Explore, Feeds and Lists', live: true },
      { key: 'bskyGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'bskyAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'bskyBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'bskyNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'bskyAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'bskyBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'bskySearchBox', group: 'Navigation', label: 'Hide the search box', live: true }
    ],
    scripts: [
      { css: ['bluesky/content.css'], js: ['bluesky/content.js'], runAt: 'document_start' },
      { css: ['common/bluesky.css'], js: ['common/watch.js', 'common/engine.js', 'common/bluesky.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'bilibili',
    title: 'Bilibili',
    matches: ['https://www.bilibili.com/*', 'https://search.bilibili.com/*', 'https://t.bilibili.com/*', 'https://space.bilibili.com/*'],
    features: [
      { key: 'biliHome', group: 'Feeds', label: 'Hide the home page recommendations', live: true },
      { key: 'biliTopbar', group: 'Navigation', label: 'No banner or category bar, only 首页 on the left; no 大会员 or 创作中心', live: true },
      { key: 'biliTrending', group: 'Ads and suggestions', label: 'Hide trending searches (热搜) and the suggested search', live: true },
      { key: 'biliRelated', group: 'Ads and suggestions', label: 'Hide recommended videos beside and after a video', live: true },
      { key: 'biliComments', group: 'Comments', label: 'Hide comments', live: true },
      { key: 'biliDanmaku', group: 'Posts and videos', label: 'Hide the danmaku list beside the player', live: true },
      { key: 'biliAds', group: 'Ads and suggestions', label: 'Hide ads, game promotions and promo floors', live: true },
      { key: 'biliCounts', group: 'Counts and badges', label: 'Hide counts (views, danmaku, likes, coins, favourites, followers)', live: true },
      { key: 'biliBadges', group: 'Counts and badges', label: 'Hide ranking honours, 点赞/粉丝 tags and avatar badges', live: true },
      { key: 'biliGray', group: 'Appearance', label: 'Grayscale interface (pictures and video stay in colour)', live: true },
      { key: 'biliAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'biliBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'biliNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'biliAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'biliBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'biliDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'biliTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'biliLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'biliLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'biliSearchBox', group: 'Navigation', label: 'Hide the search box', live: true }
    ],
    scripts: [
      { css: ['bilibili/content.css'], js: ['bilibili/content.js'], runAt: 'document_start' },
      { css: ['common/bilibili.css'], js: ['common/watch.js', 'common/engine.js', 'common/bilibili.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'facebook',
    title: 'Facebook',
    matches: ['https://www.facebook.com/*', 'https://web.facebook.com/*'],
    features: [
      { key: 'fbFeed', group: 'Feeds', label: 'Hide the home feed', live: true },
      { key: 'fbStories', group: 'Feeds', label: 'Hide stories', live: true },
      { key: 'fbReels', group: 'Feeds', label: 'Hide Reels and short videos, and the Video / Reels links', live: true },
      { key: 'fbAds', group: 'Ads and suggestions', label: 'Hide sponsored posts and ads', live: true },
      { key: 'fbPYMK', group: 'Ads and suggestions', label: 'Hide People you may know', live: true },
      { key: 'fbSuggested', group: 'Ads and suggestions', label: 'Hide suggested groups, pages and posts', live: true },
      { key: 'fbCounts', group: 'Counts and badges', label: 'Hide reaction, comment and share counts', live: true },
      { key: 'fbGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'fbComments', group: 'Comments', label: 'Hide comments', live: true },
      { key: 'fbComposer', group: 'Feeds', label: 'Hide the "What\'s on your mind?" box', live: true },
      { key: 'fbMemories', group: 'Ads and suggestions', label: 'Hide memories and birthday cards in the feed', live: true },
      { key: 'fbLeftRail', group: 'Navigation', label: 'Hide the left column (shortcuts, Explore)', live: true },
      { key: 'fbRightRail', group: 'Navigation', label: 'Hide the right column (sponsored, birthdays, contacts)', live: true },
      { key: 'fbTabs', group: 'Navigation', label: 'Hide the Video, Marketplace, Groups and Gaming tabs', live: true },
      { key: 'fbBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'fbNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'fbAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'fbBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'fbCommentNames', group: 'Comments', label: "Hide commenters' names", live: true },
      { key: 'fbCommentAvatars', group: 'Comments', label: "Hide commenters' pictures", live: true },
      { key: 'fbReplies', group: 'Comments', label: 'Hide replies', live: true },
      { key: 'fbTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'fbLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'fbLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'fbSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'fbAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['facebook/content.css'], js: ['facebook/content.js'], runAt: 'document_start' },
      { css: ['common/facebook.css'], js: ['common/watch.js', 'common/engine.js', 'common/facebook.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'linkedin',
    title: 'LinkedIn',
    matches: ['https://www.linkedin.com/*'],
    features: [
      { key: 'liFeed', group: 'Feeds', label: 'Hide the home feed', live: true },
      { key: 'liMetrics', group: 'Counts and badges', label: 'Hide counts (reactions, comments, viewers, impressions)', live: true },
      { key: 'liAds', group: 'Ads and suggestions', label: 'Hide promoted posts, ads and Premium upsells', live: true },
      { key: 'liNews', group: 'Ads and suggestions', label: 'Hide LinkedIn News, puzzles and suggestions in the side columns', live: true },
      { key: 'liGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'liBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'liNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'liAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'liBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'liDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'liCommentNames', group: 'Comments', label: "Hide commenters' names", live: true },
      { key: 'liCommentAvatars', group: 'Comments', label: "Hide commenters' pictures", live: true },
      { key: 'liReplies', group: 'Comments', label: 'Hide replies', live: true },
      { key: 'liTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'liLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'liLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'liSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'liAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['linkedin/content.css'], js: ['linkedin/content.js'], runAt: 'document_start' },
      { css: ['common/linkedin.css'], js: ['common/watch.js', 'common/engine.js', 'common/linkedin.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'tiktok',
    title: 'TikTok',
    matches: ['https://www.tiktok.com/*'],
    features: [
      { key: 'ttFeed', group: 'Feeds', label: 'Hide the For You and Explore feeds', live: true },
      { key: 'ttComments', group: 'Comments', label: 'Hide comments', live: true },
      { key: 'ttNav', group: 'Navigation', label: 'Hide For You, Explore, LIVE and Shop', live: true },
      { key: 'ttSuggested', group: 'Ads and suggestions', label: 'Hide suggested accounts', live: true },
      { key: 'ttCounts', group: 'Counts and badges', label: 'Hide counts (likes, comments, shares, views, followers)', live: true },
      { key: 'ttGray', group: 'Appearance', label: 'Grayscale interface (pictures and video stay in colour)', live: true },
      { key: 'ttRelated', group: 'Ads and suggestions', label: 'Hide related videos and the next / previous arrows', live: true },
      { key: 'ttProfileTabs', group: 'Profiles', label: 'Hide the Reposts, Favorites, Liked and Drama tabs', live: true },
      { key: 'ttMenuExtras', group: 'Navigation', label: 'Hide Upload, Short drama and Get Coins', live: true },
      { key: 'ttMusic', group: 'Posts and videos', label: 'Hide the sound line under videos', live: true },
      { key: 'ttTags', group: 'Posts and videos', label: 'Hide hashtag and search links in captions', live: true },
      { key: 'ttLoginPrompts', group: 'Navigation', label: 'Hide sign-up and log-in prompts when logged out', live: true },
      { key: 'ttBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'ttNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'ttAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'ttBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'ttCommentNames', group: 'Comments', label: "Hide commenters' names", live: true },
      { key: 'ttCommentAvatars', group: 'Comments', label: "Hide commenters' pictures", live: true },
      { key: 'ttReplies', group: 'Comments', label: 'Hide replies', live: true },
      { key: 'ttTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'ttLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'ttLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'ttSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'ttAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['tiktok/content.css'], js: ['tiktok/content.js'], runAt: 'document_start' },
      { css: ['common/tiktok.css'], js: ['common/watch.js', 'common/engine.js', 'common/tiktok.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'twitch',
    title: 'Twitch',
    matches: ['https://www.twitch.tv/*'],
    features: [
      { key: 'twHome', group: 'Feeds', label: 'Hide the front page recommendations', live: true },
      { key: 'twSideRecs', group: 'Ads and suggestions', label: 'Hide recommended and live channels in the side column (Followed stays)', live: true },
      { key: 'twChat', group: 'Navigation', label: 'Hide chat', live: true },
      { key: 'twCounts', group: 'Counts and badges', label: 'Hide viewer and follower counts', live: true },
      { key: 'twGray', group: 'Appearance', label: 'Grayscale interface (pictures and video stay in colour)', live: true },
      { key: 'twBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'twNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'twAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'twBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'twLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'twCommentNames', group: 'Comments', label: 'Chat: hide usernames', live: true },
      { key: 'twCommentAvatars', group: 'Comments', label: 'Chat: hide badges', live: true },
      { key: 'twTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'twLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'twLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'twSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'twAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['twitch/content.css'], js: ['twitch/content.js'], runAt: 'document_start' },
      { css: ['common/twitch.css'], js: ['common/watch.js', 'common/engine.js', 'common/twitch.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'pinterest',
    title: 'Pinterest',
    matches: ['https://www.pinterest.com/*', 'https://pinterest.com/*'],
    features: [
      { key: 'pinHome', group: 'Feeds', label: 'Hide the home feed', live: true },
      { key: 'pinRelated', group: 'Ads and suggestions', label: 'Hide "More to explore" under pins', live: true },
      { key: 'pinAds', group: 'Ads and suggestions', label: 'Hide promoted pins', live: true },
      { key: 'pinNav', group: 'Navigation', label: 'Hide the Today / Explore tab and Shopping', live: true },
      { key: 'pinGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'pinBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'pinNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'pinAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'pinBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'pinTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'pinLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'pinLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'pinSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'pinAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['pinterest/content.css'], js: ['pinterest/content.js'], runAt: 'document_start' },
      { css: ['common/pinterest.css'], js: ['common/watch.js', 'common/engine.js', 'common/pinterest.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'netflix',
    title: 'Netflix',
    matches: ['https://www.netflix.com/*'],
    features: [
      { key: 'nfBillboard', group: 'Ads and suggestions', label: 'Hide the trailer at the top', live: true },
      { key: 'nfPreviews', group: 'Ads and suggestions', label: 'Stop previews that play on hover', live: true },
      { key: 'nfRows', group: 'Ads and suggestions', label: 'Hide Top 10, Trending Now, Popular and Games rows', live: true },
      { key: 'nfPostplay', group: 'Ads and suggestions', label: 'Hide "Up next" and recommendations when a video ends', live: true },
      { key: 'nfBlockList', group: 'Ads and suggestions', label: 'Hide titles with your blocked words (lists at the top)', live: true },
      { key: 'nfBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'nfTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'nfLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'nfLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'nfSearchBox', group: 'Navigation', label: 'Hide the search box', live: true },
      { key: 'nfGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'nfAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['netflix/content.css'], js: ['netflix/content.js'], runAt: 'document_start' },
      { css: ['common/netflix.css'], js: ['common/watch.js', 'common/engine.js', 'common/netflix.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'gmail',
    title: 'Gmail',
    matches: ['https://mail.google.com/*'],
    features: [
      { key: 'gmAds', group: 'Ads and suggestions', label: 'Hide ads in the inbox', live: true },
      { key: 'gmBlockList', group: 'Other', label: 'Hide emails with your blocked words or senders (lists at the top)', live: true },
      { key: 'gmDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'gmGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'gmAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['gmail/content.css'], js: ['gmail/content.js'], runAt: 'document_start' },
      { css: ['common/gmail.css'], js: ['common/watch.js', 'common/engine.js', 'common/gmail.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'google',
    title: 'Google Search',
    matches: ['https://www.google.com/*'],
    features: [
      { key: 'gAI', group: 'Ads and suggestions', label: 'Hide the AI Overview', live: true },
      { key: 'gAds', group: 'Ads and suggestions', label: 'Hide sponsored results', live: true },
      { key: 'gPAA', group: 'Ads and suggestions', label: 'Hide People also ask', live: true },
      { key: 'gBoxes', group: 'Ads and suggestions', label: 'Hide Top stories, short videos, discussions, "Things to know" and "People also search for"', live: true },
      { key: 'gTrending', group: 'Ads and suggestions', label: 'Hide trending searches in the search box', live: true },
      { key: 'gBlockList', group: 'Ads and suggestions', label: 'Hide results with your blocked words or sites (lists at the top)', live: true },
      { key: 'gBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'gLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'gLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'gLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'gGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'gAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['google/content.css'], js: ['google/content.js'], runAt: 'document_start' },
      { css: ['common/google.css'], js: ['common/watch.js', 'common/engine.js', 'common/google.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'hackernews',
    title: 'Hacker News',
    matches: ['https://news.ycombinator.com/*'],
    features: [
      { key: 'hnFeed', group: 'Feeds', label: 'Hide the story lists (front page, new, best, ask, show)', live: true },
      { key: 'hnCounts', group: 'Counts and badges', label: 'Hide points and comment counts', live: true },
      { key: 'hnComments', group: 'Comments', label: 'Hide comments', live: true },
      { key: 'hnBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'hnDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'hnLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'hnCommentNames', group: 'Comments', label: "Hide commenters' names", live: true },
      { key: 'hnReplies', group: 'Comments', label: 'Hide replies', live: true },
      { key: 'hnTopBar', group: 'Navigation', label: 'Hide the whole top bar', live: true },
      { key: 'hnLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'hnLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'hnGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'hnAnimations', group: 'Appearance', label: 'No animations', live: true }
    ],
    scripts: [
      { css: ['hackernews/content.css'], js: ['hackernews/content.js'], runAt: 'document_start' },
      { css: ['common/hackernews.css'], js: ['common/watch.js', 'common/engine.js', 'common/hackernews.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'tumblr',
    title: 'Tumblr',
    matches: ['https://www.tumblr.com/*'],
    features: [
      { key: 'tumblrAds', group: 'Ads and suggestions', label: 'Hide ads, sponsored posts and Premium promos' },
      { key: 'tumblrRecommended', group: 'Ads and suggestions', label: 'Hide recommended posts, carousels and Radar' },
      { key: 'tumblrTabs', group: 'Feeds', label: 'Hide the For you / Trending / Staff picks tabs', files: ['tumblr/tabs.css'] },
      { key: 'tumblrMoreFromBlog', group: 'Ads and suggestions', label: 'Hide "More from @blog" under a post', files: ['tumblr/morefromblog.css'] },
      { key: 'tumblrFoldReblogs', group: 'Posts and videos', label: 'Fold reblogs to a "Show reblog" button' },
      { key: 'tumblrReblogToggle', group: 'Posts and videos', label: 'Button in the corner to hide or show all reblogs' },
      { key: 'tumblrUnloadReblogs', group: 'Posts and videos', label: "While reblogs are hidden (corner button), don't load them at all: the dashboard fetches more pages so it fills with original posts", live: true },
      { key: 'tumblrStackReblogs', group: 'Posts and videos', label: 'Stack several reblogs in a row from one blog under the first one' },
      { key: 'tumblrBadges', group: 'Counts and badges', label: 'Hide badges next to names and on avatars' },
      { key: 'tumblrSidebar', group: 'Navigation', label: 'Hide Explore, Communities and TumblrMart', files: ['tumblr/sidebar.css'] },
      { key: 'tumblrPostOnly', group: 'Feeds', label: "Post only: write, draft, post and edit on your own blogs, but see no one else's posts (the dashboard, Explore, tags, search and other blogs go to your blog)", live: true, input: { key: 'tumblrPostOnlyTo', type: 'select', label: 'Other pages go to', options: [['blog', 'My blog'], ['new', 'The new-post page']] } },
      { key: 'tumblrNewPosts', group: 'Counts and badges', label: 'Hide the "new posts" button and the unread count on Home (and in the tab title)', live: true },
      { key: 'tumblrWide', group: 'Appearance', label: 'Wide dashboard: no right column (search moves to the left menu), posts take its room and get shorter', live: true, input: { key: 'tumblrWideWidth', type: 'number', label: 'Post width (px, 900 if empty)', min: 0, step: 50 } },
      { key: 'tumblrSmallPosts', group: 'Appearance', label: 'Smaller posts', files: ['tumblr/smallposts.css'] },
      { key: 'tumblrGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)' },
      { key: 'tumblrAnimations', group: 'Appearance', label: 'No animations', files: ['tumblr/animations.css'] },
      { key: 'tumblrEmptyReblogs', group: 'Posts and videos', label: 'Hide reblogs that add no comment of their own' },
      { key: 'tumblrPolls', group: 'Posts and videos', label: 'Hide polls' },
      { key: 'tumblrAsks', group: 'Posts and videos', label: 'Hide asks' },
      { key: 'tumblrSeen', group: 'Posts and videos', label: 'Dim posts you have seen in the last 3 days (the same post reblogged again)' },
      { key: 'tumblrTagRules', group: 'Posts and videos', label: 'Censor, blur or always show posts by the shared tag and user list (top of the popup)', live: true },
      { key: 'tumblrBlockList', group: 'Posts and videos', label: 'Hide posts with your blocked words or accounts (lists at the top)', live: true },
      { key: 'tumblrNoInfinite', group: 'Feeds', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'tumblrAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'tumblrBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true }
    ],
    scripts: [
      { css: ['tumblr/base.css', 'tumblr/tabs.css', 'tumblr/morefromblog.css', 'tumblr/sidebar.css', 'tumblr/smallposts.css', 'tumblr/animations.css'], runAt: 'document_start' },
      { js: ['tumblr/feed.js'], runAt: 'document_start', world: 'MAIN' },
      { css: ['tumblr/wide.css'], js: ['common/watch.js', 'tumblr/wide.js'], runAt: 'document_start' },
      { css: ['tumblr/counts.css'], js: ['common/watch.js', 'tumblr/counts.js'], runAt: 'document_idle' },
      { css: ['common/postonly.css'], js: ['tumblr/postonly.js'], runAt: 'document_start' },
      { js: ['tumblr/content.js'], runAt: 'document_idle', world: 'MAIN' },
      { css: ['common/tumblr.css'], js: ['common/watch.js', 'common/engine.js', 'common/tumblr.js'], runAt: 'document_idle' },
      { css: ['common/tagrules.css'], js: ['common/watch.js', 'common/tagrules.js', 'tumblr/tags.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'lofter',
    title: 'Lofter',
    matches: ['https://*.lofter.com/*', 'http://*.lofter.com/*'],
    lists: true, // the popup shows the hidden tags / users under this site
    features: [
      { key: 'lofterBlock', group: 'Posts and videos', label: 'Hide posts with the tags and users below', files: ['lofter/block.css'] },
      { key: 'lofterBlockList', group: 'Posts and videos', label: 'Hide posts whose text has your blocked words or accounts (lists at the top)', live: true },
      { key: 'lofterOriginals', group: 'Posts and videos', label: '只看原创: hide reposts (转载)' },
      { key: 'lofterFoldLong', group: 'Posts and videos', label: 'Fold very long posts to a 展开全文 button' },
      { key: 'lofterPostOnly', group: 'Feeds', label: '只发不看 (post only): write, post and edit on your own blog, but see no one else\'s posts (the dashboard, tags, search and other blogs go to your blog)', live: true, input: { key: 'lofterPostOnlyTo', type: 'select', label: '其他页面转到', options: [['blog', '我的博客'], ['new', '发布新文章']] } },
      { key: 'lofterDark', group: 'Appearance', label: 'Dark mode and grayscale interface', files: ['lofter/dark.css', 'lofter/dark.js'] },
      { key: 'lofterTrim', group: 'Navigation', label: 'Trim the top bar, sidebar, footers, publish bar and 转载 / 分享 buttons', files: ['lofter/trim.css', 'lofter/control.css', 'lofter/control.js'] },
      { key: 'lofterTagPages', group: 'Posts and videos', label: 'Tag pages as a grid of tiles (list view)', files: ['lofter/tagpages.css'] },
      { key: 'lofterSmallPosts', group: 'Appearance', label: 'Smaller dashboard posts', files: ['lofter/smallposts.css'] },
      { key: 'lofterNoInfinite', group: 'Feeds', label: 'No infinite scrolling (a 加载更多 button instead)', files: ['lofter/more.css'] },
      { key: 'lofterRedirects', group: 'Posts and videos', label: 'Home opens your blog; other blogs open on 归档' }
    ],
    scripts: [
      { css: ['lofter/base.css', 'lofter/dark.css', 'lofter/trim.css', 'lofter/tagpages.css', 'lofter/smallposts.css', 'lofter/block.css', 'lofter/more.css'],
        js: ['lofter/dark.js', 'lofter/early.js'], runAt: 'document_start' },
      { js: ['lofter/scroll.js'], runAt: 'document_start', world: 'MAIN' },
      { css: ['common/tagrules.css'], js: ['lofter/presets.js', 'common/tagrules.js', 'lofter/content.js'], runAt: 'document_idle' },
      { css: ['common/lofter.css'], js: ['common/watch.js', 'common/engine.js', 'common/lofter.js'], runAt: 'document_idle' },
      { css: ['common/postonly.css'], js: ['lofter/postonly.js'], runAt: 'document_start' },
      { matches: ['https://www.lofter.com/control*'], css: ['lofter/control.css'], js: ['lofter/control.js'], runAt: 'document_end', allFrames: true }
    ]
  },
  {
    id: 'ao3',
    title: 'AO3',
    matches: ['https://archiveofourown.org/*', 'https://www.archiveofourown.org/*'],
    lists: 'ao3', // the popup shows the hidden tags, authors, presets and tag names under this site
    features: [
      { key: 'ao3Block', group: 'Posts and videos', label: 'Hide works with the tags and authors below (a work page is covered instead)', live: true },
      { key: 'ao3HiddenTags', group: 'Posts and videos', label: 'Also check warnings and additional tags your AO3 settings hide (asks AO3 for them; they stay hidden)', live: true },
      { key: 'ao3QuickBlock', group: 'Posts and videos', label: 'Add × after tags and "Hide author" after names', live: true },
      { key: 'ao3BlockList', group: 'Posts and videos', label: 'Hide works with your blocked words or accounts (lists at the top)', live: true },
      { key: 'ao3FoldTags', group: 'Posts and videos', label: 'Fold long tag lists in listings (warnings always show)', live: true },
      { key: 'ao3Aliases', group: 'Posts and videos', label: 'Show tags by their display names (Tags and users, at the top)', live: true },
      { key: 'ao3ShortTags', group: 'Posts and videos', label: 'Shorten every tag: drop the (Fandom) at the end', live: true },
      { key: 'ao3Filters', group: 'Posts and videos', label: 'Hide works by length, finished, last update, crossovers or already read (settings below)', live: true },
      { key: 'ao3MarkRead', group: 'Posts and videos', label: 'Mark works you have read (from works you open and your AO3 history)', live: true },
      { key: 'ao3RememberFilters', group: 'Posts and videos', label: 'Remember Sort and Filter per tag ("Clear Filters" forgets them)', live: true },
      { key: 'ao3Reader', group: 'Appearance', label: 'Reader mode on work pages: your font, size, width and spacing (settings below)', live: true },
      { key: 'ao3Comments', group: 'Comments', label: 'Hide comments and the kudos list on work pages', live: true },
      { key: 'ao3Stats', group: 'Counts and badges', label: 'Hide kudos, hits, bookmarks and comment counts', live: true },
      { key: 'ao3Trim', group: 'Navigation', label: 'Hide site announcements and the footer', live: true },
      { key: 'ao3Dark', group: 'Appearance', label: 'Dark mode', live: true },
      { key: 'ao3Small', group: 'Appearance', label: 'Smaller work listings', live: true }
    ],
    scripts: [
      { css: ['ao3/base.css'], js: ['ao3/home.js'], runAt: 'document_start' },
      { css: ['common/tagrules.css'], js: ['common/watch.js', 'lofter/presets.js', 'common/tagrules.js', 'ao3/content.js'], runAt: 'document_end' },
      { css: ['common/ao3.css'], js: ['common/watch.js', 'common/engine.js', 'common/ao3.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'discord',
    title: 'Discord',
    matches: ['https://discord.com/*', 'https://ptb.discord.com/*', 'https://canary.discord.com/*'],
    features: [
      { key: 'discordNames', group: 'Appearance', label: 'Server names instead of icons', files: ['discord/names.css', 'discord/names.js'] },
      { key: 'discordNitro', group: 'Navigation', label: 'Hide Nitro, Shop and Quests', files: ['discord/nitro.css'] },
      { key: 'discordActiveNow', group: 'Navigation', label: 'Hide the Active Now column', files: ['discord/active-now.css'] },
      { key: 'discordBlockList', group: 'Posts and videos', label: 'Hide messages with your blocked words or from blocked users (lists at the top)', live: true },
      { key: 'discordAutoplay', group: 'Posts and videos', label: 'Videos play only when you click them', live: true },
      { key: 'discordBlur', group: 'Posts and videos', label: 'Blur pictures and videos (point at one to see it)', live: true },
      { key: 'discordDates', group: 'Counts and badges', label: 'Hide dates and times', live: true },
      { key: 'discordCommentNames', group: 'Comments', label: 'Hide usernames in chat', live: true },
      { key: 'discordCommentAvatars', group: 'Comments', label: 'Hide profile pictures in chat', live: true },
      { key: 'discordReplies', group: 'Comments', label: 'Hide the replied-to message above replies', live: true },
      { key: 'discordGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'discordAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'discordNewMute', group: 'New servers', label: 'Mute every channel category in servers you join', live: true },
      { key: 'discordNewCollapse', group: 'New servers', label: 'Collapse every channel category in servers you join', live: true },
      { key: 'discordNewUnfollow', group: 'New servers', label: 'Unfollow the channels in servers you join (community servers: Browse Channels, "Show All Channels" off)', live: true },
      { key: 'discordHideServers', group: 'Navigation', label: 'Hide these servers from the server list', live: true, input: { key: 'discordServerNames', type: 'lines', label: 'Server names, one per line' } },
      { key: 'discordStale', group: 'Navigation', label: "Hide servers you haven't opened in 30 days (counting starts now; mentions always show)", live: true }
    ],
    scripts: [
      { js: ['discord/newservers.js'], runAt: 'document_idle' },
      { css: ['discord/names.css', 'discord/nitro.css', 'discord/active-now.css'], runAt: 'document_start' },
      { js: ['discord/names.js'], runAt: 'document_idle' },
      { css: ['common/discord.css'], js: ['common/watch.js', 'common/engine.js', 'common/discord.js'], runAt: 'document_idle' },
      { css: ['discord/servers.css'], js: ['common/watch.js', 'discord/servers.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'amazon',
    title: 'Amazon',
    matches: ['https://www.amazon.com/*', 'https://smile.amazon.com/*'],
    features: [
      { key: 'amazonGray', group: 'Appearance', label: 'Grayscale everything except product photos' },
      { key: 'amazonPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', files: ['amazon/prices.css'] },
      { key: 'amazonHeader', group: 'Navigation', label: 'Trim the header: nothing left of search, no second bar, short Account menu', files: ['amazon/header.css'] },
      { key: 'amazonSearch', group: 'Pages', label: 'Search: no "Narrow your search", "Related searches" or Prime sign-up lines', files: ['amazon/search.css'] },
      { key: 'amazonCompact', group: 'Appearance', label: 'Search: smaller pictures, larger titles and prices', files: ['amazon/compact.css'] },
      { key: 'amazonItemPage', group: 'Pages', label: 'Product pages: only the essentials', files: ['amazon/itempage.css'] },
      { key: 'amazonCart', group: 'Pages', label: 'Cart: only the items and subtotal', files: ['amazon/cart.css'] },
      { key: 'amazonListPrices', group: 'Prices', label: 'Hide List / Typical / Was prices and "-20%"', files: ['amazon/listprices.css'] },
      { key: 'amazonSponsored', group: 'Ads and suggestions', label: 'Hide sponsored products, ads and Rufus', files: ['amazon/sponsored.css'] },
      { key: 'amazonBadges', group: 'Counts and badges', label: "Hide Amazon's Choice / Best Seller / bought-in-past-month; gray deals", files: ['amazon/badges.css'] },
      { key: 'amazonRecs', group: 'Ads and suggestions', label: 'Hide recommendations on product pages', files: ['amazon/recs.css'] },
      { key: 'amazonHome', group: 'Pages', label: 'Empty home page (no deal windows or card rows)', files: ['amazon/home.css'] },
      { key: 'amazonPrime', group: 'Pages', label: 'Prime pages open the End membership page instead' },
      { key: 'amazonNav', group: 'Navigation', label: 'Hide the links bar and footer; gray top bar', files: ['amazon/nav.css'] },
      { key: 'amazonAnimations', group: 'Appearance', label: 'No animations', files: ['amazon/animations.css'] },
      { key: 'amazonBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'amazonLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'amazonLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'amazonLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'amazonPressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['amazon/base.css', 'amazon/animations.css', 'amazon/sponsored.css', 'amazon/listprices.css', 'amazon/prices.css', 'amazon/badges.css', 'amazon/home.css', 'amazon/nav.css', 'amazon/recs.css',
        'amazon/header.css', 'amazon/search.css', 'amazon/compact.css', 'amazon/itempage.css', 'amazon/cart.css'],
        js: ['amazon/content.js'], runAt: 'document_start' },
      { css: ['common/amazon.css'], js: ['common/watch.js', 'common/engine.js', 'common/amazon.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'ebay',
    title: 'eBay',
    matches: ['https://www.ebay.com/*', 'https://cart.ebay.com/*', 'https://pay.ebay.com/*'],
    features: [
      { key: 'ebayGray', group: 'Appearance', label: 'Grayscale everything except product photos' },
      { key: 'ebayPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', files: ['ebay/prices.css'] },
      { key: 'ebayHeader', group: 'Navigation', label: 'Trim the header: nothing left of search, no category bar, only the My eBay menu (Summary, Recently Viewed, Purchase History)', files: ['ebay/header.css'] },
      { key: 'ebayHome', group: 'Pages', label: 'Empty home page', files: ['ebay/home.css'] },
      { key: 'ebaySearch', group: 'Pages', label: 'Search: no related searches, filter chips, "Picked for you" or "Deals" strips (the Filter column stays)', files: ['ebay/search.css'] },
      { key: 'ebayCompact', group: 'Appearance', label: 'Search: smaller pictures, larger titles and prices', files: ['ebay/compact.css'] },
      { key: 'ebayItemPage', group: 'Pages', label: 'Item pages: only the essentials, smaller description pictures', files: ['ebay/itempage.css', 'ebay/desc.css'] },
      { key: 'ebayCart', group: 'Pages', label: 'Cart and checkout: only the items and totals', files: ['ebay/cart.css'] },
      { key: 'ebaySponsored', group: 'Ads and suggestions', label: 'Hide sponsored results and store banners', files: ['ebay/sponsored.css'] },
      { key: 'ebayListPrices', group: 'Prices', label: 'Hide "was" prices and "% off"', files: ['ebay/listprices.css'] },
      { key: 'ebayBadges', group: 'Counts and badges', label: 'Hide "sold", "watchers", "in carts" and coupon lines', files: ['ebay/badges.css'] },
      { key: 'ebayFooter', group: 'Navigation', label: 'Footer: only Help & Contact', files: ['ebay/footer.css'] },
      { key: 'ebayAnimations', group: 'Appearance', label: 'No animations', files: ['ebay/animations.css'] },
      { key: 'ebayBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'ebayLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'ebayLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'ebayLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'ebayPressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['ebay/base.css', 'ebay/animations.css', 'ebay/header.css', 'ebay/home.css', 'ebay/search.css', 'ebay/compact.css', 'ebay/itempage.css',
        'ebay/cart.css', 'ebay/sponsored.css', 'ebay/listprices.css', 'ebay/badges.css', 'ebay/footer.css', 'ebay/prices.css'],
        js: ['ebay/content.js'], runAt: 'document_start' },
      { matches: ['https://itm.ebaydesc.com/*', 'https://vi.vipr.ebaydesc.com/*'], css: ['ebay/desc.css'], runAt: 'document_start', allFrames: true },
      { css: ['common/ebay.css'], js: ['common/watch.js', 'common/engine.js', 'common/ebay.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'temu',
    title: 'Temu',
    matches: ['https://www.temu.com/*'],
    features: [
      { key: 'temuGray', group: 'Appearance', label: 'Grayscale everything except product photos' },
      { key: 'temuPromoGray', group: 'Appearance', label: 'Grayscale promotions (when the above is off)', files: ['temu/promos.css'] },
      { key: 'temuPrices', group: 'Prices', label: 'Round prices up to whole dollars' },
      { key: 'temuHeader', group: 'Navigation', label: 'Trim the header: nothing left of search, no hover menus, short account menu', files: ['temu/header.css'] },
      { key: 'temuHome', group: 'Pages', label: 'Home page: no feed, deals or "Shop now, pay later"', files: ['temu/home.css'] },
      { key: 'temuCards', group: 'Pages', label: 'Item cards: no ads, original prices or discount labels', files: ['temu/cards.css'] },
      { key: 'temuSmallCards', group: 'Appearance', label: 'Smaller item cards', files: ['temu/smallcards.css'] },
      { key: 'temuSearch', group: 'Pages', label: 'Search: only the Filters button, no "Related searches"', files: ['temu/search.css'] },
      { key: 'temuItemPage', group: 'Pages', label: 'Item pages: only the essentials', files: ['temu/itempage.css'] },
      { key: 'temuCart', group: 'Pages', label: 'Cart and checkout: only the items and totals', files: ['temu/cart.css'] },
      { key: 'temuPopups', group: 'Pages', label: 'Block promotional pop-ups', files: ['temu/popups.css'] },
      { key: 'temuToolbar', group: 'Navigation', label: 'Hide the Messages and Feedback side buttons', files: ['temu/toolbar.css'] },
      { key: 'temuFooter', group: 'Navigation', label: 'Footer: only Customer service and Help', files: ['temu/footer.css'] },
      { key: 'temuAnimations', group: 'Appearance', label: 'No animations', files: ['temu/animations.css'] },
      { key: 'temuBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'temuNoInfinite', group: 'Pages', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'temuPressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['temu/base.css', 'temu/promos.css', 'temu/home.css', 'temu/header.css', 'temu/cards.css', 'temu/footer.css', 'temu/popups.css',
        'temu/toolbar.css', 'temu/animations.css', 'temu/smallcards.css', 'temu/search.css', 'temu/itempage.css', 'temu/cart.css'], runAt: 'document_start' },
      { js: ['temu/content.js'], runAt: 'document_idle' },
      { css: ['common/temu.css'], js: ['common/watch.js', 'common/engine.js', 'common/temu.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'weee',
    title: 'Weee! / MásGusto',
    matches: ['https://www.weee.com/*', 'https://www.masgusto.com/*'],
    features: [
      { key: 'weeePromos', group: 'Appearance', label: 'Grayscale and shrink promotions', files: ['weee/promos.css'] },
      { key: 'weeePrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', files: ['weee/prices.css'] },
      { key: 'weeeLayout', group: 'Pages', label: 'Hide the sidebar, category bars, hot searches and footer', files: ['weee/layout.css'] },
      { key: 'weeeFeed', group: 'Pages', label: 'Hide the home page feed', files: ['weee/feed.css'] },
      { key: 'weeeCards', group: 'Pages', label: 'Smaller item cards, no rankings / % off / original prices', files: ['weee/cards.css'] },
      { key: 'weeeSearch', group: 'Pages', label: 'Compact search results', files: ['weee/search.css'] },
      { key: 'weeeItemPage', group: 'Pages', label: 'Item pages: extra sections removed', files: ['weee/itempage.css'] },
      { key: 'weeeAccount', group: 'Pages', label: 'Trim the account menus and order cards', files: ['weee/account.css'] },
      { key: 'weeeAnimations', group: 'Appearance', label: 'No animations', files: ['weee/animations.css'] },
      { key: 'weeeBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'weeeNoInfinite', group: 'Pages', label: 'No infinite scrolling (stop after the first page)', live: true },
      { key: 'weeeLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'weeeGray', group: 'Appearance', label: 'Grayscale interface (pictures stay in colour)', live: true },
      { key: 'weeePressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['weee/base.css', 'weee/promos.css', 'weee/layout.css', 'weee/animations.css', 'weee/feed.css', 'weee/cards.css', 'weee/prices.css',
        'weee/itempage.css', 'weee/search.css', 'weee/account.css'], js: ['weee/early.js'], runAt: 'document_start' },
      { js: ['weee/content.js'], runAt: 'document_idle' },
      { css: ['common/weee.css'], js: ['common/watch.js', 'common/engine.js', 'common/weee.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'etsy',
    title: 'Etsy',
    matches: ['https://www.etsy.com/*'],
    features: [
      { key: 'etsyPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'etsySponsored', group: 'Ads and suggestions', label: 'Hide sponsored results and ads', live: true },
      { key: 'etsyBadges', group: 'Counts and badges', label: "Hide \"Bestseller\", \"bought\" / \"sold\" counts and \"only N left\" labels", live: true },
      { key: 'etsyListPrices', group: 'Prices', label: "Hide \"was\" prices, \"% off\" and \"Save $\u2026\"", live: true },
      { key: 'etsyRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"You may also like\", \"Similar items\", \u2026)", live: true },
      { key: 'etsyVideos', group: 'Pages', label: 'Search: no videos playing on listings', live: true },
      { key: 'etsyCatNav', group: 'Navigation', label: 'Hide the category bar under the search box', live: true },
      { key: 'etsyFooter', group: 'Navigation', label: 'Hide the footer', live: true },
      { key: 'etsyGray', group: 'Appearance', label: 'Grayscale everything except product photos', live: true },
      { key: 'etsyAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'etsyBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'etsyLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'etsyLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'etsyLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'etsyPressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['etsy/content.css'], js: ['shop/engine.js', 'etsy/content.js'], runAt: 'document_start' },
      { css: ['common/etsy.css'], js: ['common/watch.js', 'common/engine.js', 'common/etsy.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'walmart',
    title: 'Walmart',
    matches: ['https://www.walmart.com/*'],
    features: [
      { key: 'walmartPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'walmartSponsored', group: 'Ads and suggestions', label: 'Hide sponsored results and ads', live: true },
      { key: 'walmartBadges', group: 'Counts and badges', label: "Hide \"Bestseller\", \"bought\" / \"sold\" counts and \"only N left\" labels", live: true },
      { key: 'walmartListPrices', group: 'Prices', label: "Hide \"was\" prices, \"% off\" and \"Save $\u2026\"", live: true },
      { key: 'walmartRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"You may also like\", \"Similar items\", \u2026)", live: true },
      { key: 'walmartSparky', group: 'Navigation', label: 'Hide the Sparky AI assistant', live: true },
      { key: 'walmartHeader', group: 'Navigation', label: 'Header: hide the department links bar and delivery banners', live: true },
      { key: 'walmartFooter', group: 'Navigation', label: 'Hide the footer', live: true },
      { key: 'walmartGray', group: 'Appearance', label: 'Grayscale everything except product photos', live: true },
      { key: 'walmartAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'walmartBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'walmartLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'walmartLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'walmartLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'walmartPressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['walmart/content.css'], js: ['shop/engine.js', 'walmart/content.js'], runAt: 'document_start' },
      { css: ['common/walmart.css'], js: ['common/watch.js', 'common/engine.js', 'common/walmart.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'target',
    title: 'Target',
    matches: ['https://www.target.com/*'],
    features: [
      { key: 'targetPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'targetSponsored', group: 'Ads and suggestions', label: 'Hide sponsored results and ads', live: true },
      { key: 'targetBadges', group: 'Counts and badges', label: "Hide \"Bestseller\", \"bought\" / \"sold\" counts and \"only N left\" labels", live: true },
      { key: 'targetListPrices', group: 'Prices', label: "Hide \"was\" prices, \"% off\" and \"Save $\u2026\"", live: true },
      { key: 'targetRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"You may also like\", \"Similar items\", \u2026)", live: true },
      { key: 'targetHeader', group: 'Navigation', label: 'Header: hide Target Circle, Registry, Weekly Ad and Ask Target', live: true },
      { key: 'targetFooter', group: 'Navigation', label: 'Hide the footer', live: true },
      { key: 'targetGray', group: 'Appearance', label: 'Grayscale everything except product photos', live: true },
      { key: 'targetAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'targetBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'targetLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'targetLogo', group: 'Navigation', label: 'Hide the logo', live: true },
      { key: 'targetLogoLink', group: 'Navigation', label: "The logo doesn't open the home page", live: true },
      { key: 'targetPressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['target/content.css'], js: ['shop/engine.js', 'target/content.js'], runAt: 'document_start' },
      { css: ['common/target.css'], js: ['common/watch.js', 'common/engine.js', 'common/target.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'aliexpress',
    title: 'AliExpress',
    matches: ['https://www.aliexpress.us/*', 'https://www.aliexpress.com/*', 'https://*.aliexpress.com/*'],
    features: [
      { key: 'aliexpressPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'aliexpressSponsored', group: 'Ads and suggestions', label: 'Hide sponsored results and ads', live: true },
      { key: 'aliexpressBadges', group: 'Counts and badges', label: "Hide \"Bestseller\", \"bought\" / \"sold\" counts and \"only N left\" labels", live: true },
      { key: 'aliexpressListPrices', group: 'Prices', label: "Hide \"was\" prices, \"% off\" and \"Save $\u2026\"", live: true },
      { key: 'aliexpressRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"You may also like\", \"Similar items\", \u2026)", live: true },
      { key: 'aliexpressSimilar', group: 'Ads and suggestions', label: "Search: hide the \"See preview\" and \"Similar items\" buttons", live: true },
      { key: 'aliexpressFooter', group: 'Navigation', label: 'Hide the footer', live: true },
      { key: 'aliexpressGray', group: 'Appearance', label: 'Grayscale everything except product photos', live: true },
      { key: 'aliexpressAnimations', group: 'Appearance', label: 'No animations', live: true },
      { key: 'aliexpressBlockList', group: 'Pages', label: 'Hide items with your blocked words (lists at the top)', live: true },
      { key: 'aliexpressLowercase', group: 'Appearance', label: 'Lowercase titles', live: true },
      { key: 'aliexpressPressure', group: 'Prices', label: 'Hide urgency (only N left, countdowns, N bought / viewing) and "bought together" boxes', live: true }
    ],
    scripts: [
      { css: ['aliexpress/content.css'], js: ['shop/engine.js', 'aliexpress/content.js'], runAt: 'document_start' },
      { css: ['common/aliexpress.css'], js: ['common/watch.js', 'common/engine.js', 'common/aliexpress.js'], runAt: 'document_idle' },
      { css: ['common/pressure.css'], js: ['common/watch.js', 'common/pressure.js'], runAt: 'document_idle' }
    ]
  },
  {
    id: 'ubereats',
    title: 'Uber Eats',
    matches: ['https://www.ubereats.com/*'],
    features: [
      { key: 'uePrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'ueSponsored', group: 'Ads and suggestions', label: "Hide sponsored stores, items and ads", live: true },
      { key: 'uePromos', group: 'Ads and suggestions', label: "Hide offers and deals (\"% off\", \"Buy 1, get 1\", promo banners)", live: true },
      { key: 'ueUpsell', group: 'Ads and suggestions', label: "Hide membership upsells (Uber One, DashPass, Lyft Pink, \u2026)", live: true },
      { key: 'ueRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"Featured\", \"Popular near you\", \"Complete your meal\", \u2026)", live: true },
      { key: 'ueBadges', group: 'Counts and badges', label: "Hide \"#1 most liked\", \"Popular\" and similar labels", live: true },
      { key: 'ueRatings', group: 'Counts and badges', label: "Hide ratings and review counts", live: true },
      { key: 'ueListPrices', group: 'Prices', label: "Hide \"was\" prices and \"% off\"", live: true },
      { key: 'ueFooter', group: 'Navigation', label: "Hide the footer and \"Popular cities / chains\" link lists", live: true },
      { key: 'ueBlockList', group: 'Posts and videos', label: "Hide stores and items with your blocked words (lists at the top)", live: true },
      { key: 'ueNoInfinite', group: 'Feeds', label: "No infinite scrolling (stop after the first page)", live: true },
      { key: 'ueLogoLink', group: 'Navigation', label: "The logo doesn't open the home feed", live: true },
      { key: 'ueGray', group: 'Appearance', label: "Grayscale everything except food and product photos", live: true },
      { key: 'ueAnimations', group: 'Appearance', label: "No animations", live: true }
    ],
    scripts: [
      { css: ['ubereats/content.css'], js: ['common/watch.js', 'shop/engine.js', 'common/engine.js', 'ubereats/content.js'], runAt: 'document_start' }
    ]
  },
  {
    id: 'doordash',
    title: 'DoorDash',
    matches: ['https://www.doordash.com/*'],
    features: [
      { key: 'ddPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'ddSponsored', group: 'Ads and suggestions', label: "Hide sponsored stores, items and ads", live: true },
      { key: 'ddPromos', group: 'Ads and suggestions', label: "Hide offers and deals (\"% off\", \"Buy 1, get 1\", promo banners)", live: true },
      { key: 'ddUpsell', group: 'Ads and suggestions', label: "Hide membership upsells (Uber One, DashPass, Lyft Pink, \u2026)", live: true },
      { key: 'ddRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"Featured\", \"Popular near you\", \"Complete your meal\", \u2026)", live: true },
      { key: 'ddBadges', group: 'Counts and badges', label: "Hide \"#1 most liked\", \"Popular\" and similar labels", live: true },
      { key: 'ddRatings', group: 'Counts and badges', label: "Hide ratings and review counts", live: true },
      { key: 'ddListPrices', group: 'Prices', label: "Hide \"was\" prices and \"% off\"", live: true },
      { key: 'ddBell', group: 'Navigation', label: "Hide the notification bell", live: true },
      { key: 'ddFooter', group: 'Navigation', label: "Hide the footer and \"Trending\" link lists", live: true },
      { key: 'ddBlockList', group: 'Posts and videos', label: "Hide stores and items with your blocked words (lists at the top)", live: true },
      { key: 'ddNoInfinite', group: 'Feeds', label: "No infinite scrolling (stop after the first page)", live: true },
      { key: 'ddLogoLink', group: 'Navigation', label: "The logo doesn't open the home feed", live: true },
      { key: 'ddGray', group: 'Appearance', label: "Grayscale everything except food and product photos", live: true },
      { key: 'ddAnimations', group: 'Appearance', label: "No animations", live: true }
    ],
    scripts: [
      { css: ['doordash/content.css'], js: ['common/watch.js', 'shop/engine.js', 'common/engine.js', 'doordash/content.js'], runAt: 'document_start' }
    ]
  },
  {
    id: 'grubhub',
    title: 'Grubhub / Seamless',
    matches: ['https://www.grubhub.com/*', 'https://www.seamless.com/*'],
    features: [
      { key: 'ghPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'ghSponsored', group: 'Ads and suggestions', label: "Hide sponsored stores, items and ads", live: true },
      { key: 'ghPromos', group: 'Ads and suggestions', label: "Hide offers and deals (\"% off\", \"Buy 1, get 1\", promo banners)", live: true },
      { key: 'ghUpsell', group: 'Ads and suggestions', label: "Hide membership upsells (Uber One, DashPass, Lyft Pink, \u2026)", live: true },
      { key: 'ghRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"Featured\", \"Popular near you\", \"Complete your meal\", \u2026)", live: true },
      { key: 'ghBadges', group: 'Counts and badges', label: "Hide \"#1 most liked\", \"Popular\" and similar labels", live: true },
      { key: 'ghRatings', group: 'Counts and badges', label: "Hide ratings and review counts", live: true },
      { key: 'ghListPrices', group: 'Prices', label: "Hide \"was\" prices and \"% off\"", live: true },
      { key: 'ghFooter', group: 'Navigation', label: "Hide the footer", live: true },
      { key: 'ghBlockList', group: 'Posts and videos', label: "Hide stores and items with your blocked words (lists at the top)", live: true },
      { key: 'ghNoInfinite', group: 'Feeds', label: "No infinite scrolling (stop after the first page)", live: true },
      { key: 'ghLogoLink', group: 'Navigation', label: "The logo doesn't open the home feed", live: true },
      { key: 'ghGray', group: 'Appearance', label: "Grayscale everything except food and product photos", live: true },
      { key: 'ghAnimations', group: 'Appearance', label: "No animations", live: true }
    ],
    scripts: [
      { css: ['grubhub/content.css'], js: ['common/watch.js', 'shop/engine.js', 'common/engine.js', 'grubhub/content.js'], runAt: 'document_start' }
    ]
  },
  {
    id: 'instacart',
    title: 'Instacart',
    matches: ['https://www.instacart.com/*'],
    features: [
      { key: 'icPrices', group: 'Prices', label: 'Round prices up to the next $0.25 (≈ tag shows the real price)', live: true },
      { key: 'icSponsored', group: 'Ads and suggestions', label: "Hide sponsored stores, items and ads", live: true },
      { key: 'icPromos', group: 'Ads and suggestions', label: "Hide offers and deals (\"% off\", \"Buy 1, get 1\", promo banners)", live: true },
      { key: 'icUpsell', group: 'Ads and suggestions', label: "Hide membership upsells (Uber One, DashPass, Lyft Pink, \u2026)", live: true },
      { key: 'icRecs', group: 'Ads and suggestions', label: "Hide recommendations (\"Featured\", \"Popular near you\", \"Complete your meal\", \u2026)", live: true },
      { key: 'icBadges', group: 'Counts and badges', label: "Hide \"#1 most liked\", \"Popular\" and similar labels", live: true },
      { key: 'icRatings', group: 'Counts and badges', label: "Hide ratings and review counts", live: true },
      { key: 'icListPrices', group: 'Prices', label: "Hide \"was\" prices and \"% off\"", live: true },
      { key: 'icFooter', group: 'Navigation', label: "Hide the footer", live: true },
      { key: 'icBlockList', group: 'Posts and videos', label: "Hide stores and items with your blocked words (lists at the top)", live: true },
      { key: 'icNoInfinite', group: 'Feeds', label: "No infinite scrolling (stop after the first page)", live: true },
      { key: 'icLogoLink', group: 'Navigation', label: "The logo doesn't open the home feed", live: true },
      { key: 'icGray', group: 'Appearance', label: "Grayscale everything except food and product photos", live: true },
      { key: 'icAnimations', group: 'Appearance', label: "No animations", live: true }
    ],
    scripts: [
      { css: ['instacart/content.css'], js: ['common/watch.js', 'shop/engine.js', 'common/engine.js', 'instacart/content.js'], runAt: 'document_start' }
    ]
  },
  {
    id: 'uber',
    title: 'Uber',
    matches: ['https://m.uber.com/*', 'https://riders.uber.com/*'],
    features: [
      { key: 'uberPrices', group: 'Prices', label: 'Round fares up to the next $0.25 (≈ tag shows the real fare)', live: true },
      { key: 'uberPromos', group: 'Ads and suggestions', label: "Hide offers and promo banners (\"% off your next ride\", \u2026)", live: true },
      { key: 'uberUpsell', group: 'Ads and suggestions', label: "Hide membership upsells (Uber One, DashPass, Lyft Pink, \u2026)", live: true },
      { key: 'uberRecs', group: 'Ads and suggestions', label: "Hide cross-promotions and suggestions (Uber Eats, rentals, \"Explore\", \u2026)", live: true },
      { key: 'uberLogoLink', group: 'Navigation', label: "The logo doesn't open the home feed", live: true },
      { key: 'uberGray', group: 'Appearance', label: "Grayscale interface (the map stays in colour)", live: true },
      { key: 'uberAnimations', group: 'Appearance', label: "No animations", live: true }
    ],
    scripts: [
      { css: ['uber/content.css'], js: ['common/watch.js', 'shop/engine.js', 'common/engine.js', 'uber/content.js'], runAt: 'document_start' }
    ]
  },
  {
    id: 'lyft',
    title: 'Lyft',
    matches: ['https://ride.lyft.com/*'],
    features: [
      { key: 'lyftPrices', group: 'Prices', label: 'Round fares up to the next $0.25 (≈ tag shows the real fare)', live: true },
      { key: 'lyftPromos', group: 'Ads and suggestions', label: "Hide offers and promo banners (\"% off your next ride\", \u2026)", live: true },
      { key: 'lyftUpsell', group: 'Ads and suggestions', label: "Hide membership upsells (Uber One, DashPass, Lyft Pink, \u2026)", live: true },
      { key: 'lyftRecs', group: 'Ads and suggestions', label: "Hide suggestions (rentals, bikes and scooters, \"Explore\", \u2026)", live: true },
      { key: 'lyftLogoLink', group: 'Navigation', label: "The logo doesn't open the home feed", live: true },
      { key: 'lyftGray', group: 'Appearance', label: "Grayscale interface (the map stays in colour)", live: true },
      { key: 'lyftAnimations', group: 'Appearance', label: "No animations", live: true }
    ],
    scripts: [
      { css: ['lyft/content.css'], js: ['common/watch.js', 'shop/engine.js', 'common/engine.js', 'lyft/content.js'], runAt: 'document_start' }
    ]
  }
];

// The popup's headings, in order, and the sites under each.
self.SD_CATEGORIES = [
  { title: 'Social media', sites: ['x', 'instagram', 'facebook', 'bluesky', 'linkedin', 'pinterest'] },
  { title: 'Video', sites: ['youtube', 'tiktok', 'twitch', 'netflix', 'bilibili'] },
  { title: 'Forums and chat', sites: ['reddit', 'discord', 'hackernews'] },
  { title: 'Blogs and fan works', sites: ['tumblr', 'lofter', 'ao3'] },
  { title: 'Search and email', sites: ['google', 'gmail'] },
  { title: 'Shopping', sites: ['amazon', 'ebay', 'temu', 'etsy', 'walmart', 'target', 'aliexpress'] },
  { title: 'Food and groceries', sites: ['ubereats', 'doordash', 'grubhub', 'instacart', 'weee'] },
  { title: 'Rides', sites: ['uber', 'lyft'] }
];
