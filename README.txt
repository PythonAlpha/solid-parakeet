ALPHA GALLERY — CLEAN TIMELINE EDITION
ONE PLACE. EVERY MEMORY.

FILES
- index.html — gallery structure
- style.css — responsive interface and scroll-aware header
- script.js — media.txt parser, date inference, timeline and viewer
- media.txt — the single content file for every media type
- DATE_METADATA_FORMAT.txt — simple date syntax and limitations

ADDING CONTENT
Edit media.txt. Put one URL on each line. Photos, videos, YouTube links, audio and other files all go in this one file.

Optional explicit date:
2026-12-01 | https://example.com/photo.jpg

The date is only YYYY-MM-DD. No time, dollar signs, blocks or separators between posts are required. If the date is already present in a supported filename or JPEG EXIF metadata, just add the URL.

DATE ESTIMATION
1. Explicit YYYY-MM-DD date in media.txt has highest priority.
2. Otherwise, the gallery checks a date in the URL filename.
3. For JPEG photos, it also attempts to read EXIF capture date when the host allows CORS.
4. If no date is found, it uses the closest dated media item above or below it in the order of media.txt. If equally close, it chooses the following item. Items after the final dated item inherit the last known date.
5. Media with no known or neighbouring date remains Undated.

This inference follows the order of entries in media.txt before the gallery sorts items into the timeline. It is a practical estimate, not recovered original metadata.

HEADER BEHAVIOUR
The compact top bar hides while the page scrolls down and reappears when the user scrolls back up. It remains visible near the top of the page. There is no add button: all content is managed in media.txt.

MEDIA DISPLAY
- GitHub /blob/ links are converted to raw.githubusercontent.com links.
- Image previews use lazy loading and show a fallback if a host blocks or fails the image.
- YouTube links use YouTube thumbnail and embed endpoints.
- Direct video and audio URLs open in the native browser player.
- Other links open as files in a new tab.

REAL-WORLD LIMITS
Remote media hosts must permit public embedding. Some hosts block hotlinking, CORS requests, or browser playback. A video file's original capture date is not consistently available to browser JavaScript through a remote URL; use the optional YYYY-MM-DD prefix when that date matters. GitHub Pages hosts this gallery, not unlimited media storage. Browser, bandwidth, provider and codec limits still apply. No artificial application-level item-count cap is imposed.

TESTING
JavaScript syntax is checked, but the site still needs testing with your actual media URLs and on physical Android, tablet and desktop screens.
