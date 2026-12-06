2026-10-11: the 7 page-load `MutationObserver(init).observe(document, {childList: true})` calls per top frame (since removed, see 'Lazy observers and open follow-ups.md') made no measurable memory difference on archivebot.com in Chrome or Firefox over 30 min; the page's own growth was identical without the extension.

How the user wants such tests run: expand the log windows (press `a`), keep the tab in the background (another idle tab in front), measure the content process, not just the JS heap.

- Chrome: see 'Loading the extension in Chromium.md' (branded Chrome refuses this MV2 manifest; wrap the content_scripts in an MV3 shim).
- Firefox: `memory_info_dumper.watch_fifo.enabled` does nothing; `kill -s RTMIN+1 <parent pid>` writes `unified-memory-report-*.json.gz` (after GC/CC) to MOZ_UPLOAD_DIR or TMPDIR.
