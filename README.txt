ALPHA GALLERY
ONE PLACE. EVERY MEMORY.

FILES
- index.html — page structure
- style.css — responsive visual design
- script.js — text-file parser, timeline, media viewer and long-video player
- data.js — local IndexedDB storage for long-video records
- photos.txt — edit this file to add normal posts and media links
- DATE_METADATA_FORMAT.txt — text-file syntax reference

NORMAL CONTENT WORKFLOW
1. Add or edit media URLs in photos.txt.
2. Separate posts with a line containing only $.
3. Do not enter a manual date when the media already has the correct date metadata.
4. When a date is missing or must be overridden, put a $date ...$ line at the beginning of that post block.
5. Publish photos.txt together with the other files in the repository. Refresh the site to load the new content.

The general-purpose add (+) button, side navigation and bottom navigation have been removed. The only add control is the dedicated Long video button.

IMAGE DISPLAY FIXES
- GitHub /blob/ media URLs are converted to raw.githubusercontent.com URLs.
- Image detection uses URL path extensions rather than the full query string.
- Image elements have an explicit fallback when a remote host blocks or fails the request.
- Supported JPEG EXIF date tags are checked when the remote server permits CORS. Filename date detection is the fallback.
- If a remote host blocks cross-origin image access, use its direct/raw image URL or a host that allows public image embedding. A web page URL is not the same as a direct image URL.

LONG VIDEO LIMITATION
The dedicated long-video tool expects compatible fragmented MP4 segments with matching codec and timestamps, plus an initialization segment when required. It cannot join unrelated complete MP4 files. Segment requests need CORS permission. Long-video entries created with the button are stored in that browser's IndexedDB and do not automatically sync to other devices or browsers.

HOSTING AND STORAGE
Normal gallery posts are read from photos.txt, so media stays hosted at its original URLs. GitHub Pages hosts the gallery files, not unlimited video/image storage. Browser, network, codec, provider and CORS limits still apply. There is no application-level item-count cap.

TESTING
This revision has been syntax-checked, but not fully QA-tested on physical Android, iOS, tablet and desktop devices. Test representative image hosts and media links after publishing. Keep independent copies of important media.
