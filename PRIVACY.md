# Privacy policy: Unslop Channel Check browser extension

Effective 2026-12-08. Applies to the Unslop Channel Check extension for Chrome, Edge and Firefox, version 0.6.0 and later. The command line tool and MCP server in this repository run on your own computer and follow the same rules.

## Short version

The extension has no server, no account and no telemetry. Nothing you check is uploaded to the developer or to anyone else. Everything it reads stays in your browser, and **Clear data** in the side panel deletes it.

## What the extension reads

When you click **Check this channel** on a YouTube channel or video page, the extension reads, from YouTube:

- the address of the YouTube page in your active tab, to know which channel to check (it can only see addresses on www.youtube.com and youtu.be);
- the channel's public information: name, description, its list of public videos, their titles, descriptions, dates and durations;
- the public thumbnails of those videos, from i.ytimg.com;
- the transcripts of a sample of about 12 videos, and a sample of public comments.

If you save a YouTube Data API key on the options page, the video list comes from the official YouTube Data API on www.googleapis.com instead of public pages.

## Where it goes

- **Nowhere but your browser.** The check is computed by code inside the extension. The developer runs no server and receives nothing: no channel data, no results, no usage statistics, no crash reports.
- **Requests go only to YouTube and Google.** The extension sends requests only to www.youtube.com, youtu.be, i.ytimg.com and, when you saved a key, www.googleapis.com. The requests the extension sends itself omit cookies. Your API key is sent only to www.googleapis.com, with YouTube Data API requests.
- **Requests sent through an open youtube.com tab.** YouTube refuses its "next page" requests (the full upload history and comments) when they come from an extension page. A small script on youtube.com pages sends those few requests from a youtube.com tab you have open, to www.youtube.com only, without cookies and without changing any header.
- **Transcripts are read in a background tab.** To read transcripts, the extension opens each sampled video in a background tab, muted and paused, one at a time, presses the page's own "Show transcript" button, reads the lines, and closes the tab. In Firefox, which does not draw a page in a background tab, each video opens instead in a small muted window that does not take focus, and the window closes after the read. That tab or window is a normal YouTube page: if you are signed in to YouTube, it uses your YouTube session, and the videos may appear in your YouTube watch history or count as a view, as if you had opened them yourself. That history is kept by YouTube under Google's privacy policy, not by this extension.

## What is stored, and for how long

In the extension's local storage (`chrome.storage.local`), on your computer only:

- your optional YouTube Data API key;
- the last report, so it is still there when you reopen the panel;
- a cache of the pages and transcripts already read, so a second check is faster;
- your choice of report language (English or Vietnamese).

They stay until you click **Clear data** in the side panel, or remove the extension. Reports you download as .md, .json or .html files are saved where your browser saves downloads, and are yours to keep or delete.

## What the extension never does

- It never sells, shares or transfers any data, and never uses it for advertising, credit or lending decisions, or any purpose other than checking the channel you asked to check.
- It never signs in, posts, likes, comments, subscribes or changes anything on YouTube.
- It never reads pages outside www.youtube.com and youtu.be, and never loads or runs code from the internet.

## Children

The extension is a tool for YouTube creators and is not directed at children.

## Changes

A change to this policy is made in this file, in the public repository, with its date. The history of every change is in the repository's commit log.

## Contact

Open an issue at https://github.com/udify-hq/unslop-channel/issues.
