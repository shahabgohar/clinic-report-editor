# Modified version of ONLYOFFICE Docs

This is a modified version of ONLYOFFICE Docs Community Edition 10.0.0 (build 169). It is based on
the original ONLYOFFICE software developed by Ascensio System SIA, and was modified between
22 and 24 December 2026. It is not the original software, and Ascensio System SIA has not approved or endorsed it.

Licence: GNU Affero General Public License version 3, with ONLYOFFICE's additional terms
(`LICENSE.txt`). It comes with no warranty.

ONLYOFFICE is a trademark of Ascensio System SIA. This version doesn't use its logo.

| Date | Change | Where |
|---|---|---|
| 22 December 2026 | A red wavy line under words a checker says are wrong, on this person's screen only | `patches/check-marks.js`: one file added to the word editor, on hook points already in ONLYOFFICE's source |
| 22 December 2026 | Toolbar tabs and buttons hidden, the logo not shown, another header colour | `patches/clean-toolbar.css`: one style sheet added |
| 22 December 2026 | These notices in the editor, its own name, and links to the licence and the source | `patches/notice.js`: one script added |
| 22 December 2026 | With two or more people in a document, what is typed while the editor waits for a lock (after Enter, bold and the like) is kept and typed in order when the answer comes, instead of being thrown away; a key the server refuses is pressed again | `patches/keep-typing.js`: one file added to the word editor, wrapping five of its functions |
| 22 December 2026 | In the Simple Markup view, words people added are drawn like the rest of the text (no writer's colour, no underline); Markup still shows each writer's colour, and the pages are drawn again on a switch. The two views are called "Black text" and "Who wrote what" in the English menu | `patches/black-text.js`: one file added to the word editor; `patches/words-en.json` and `set-words.py`: four of the English menu's words |
| 22 December 2026 | Formatting part of someone's words (bold, say) keeps those words as that person's, as they were; the formatting is still tracked as the formatter's | `patches/keep-writer.js`: one file added to the word editor |
| 22 December 2026 | Typing in a part a content control locks shows a tip by the cursor, in ONLYOFFICE's own tip style, instead of nothing | `patches/locked-parts.js`: one file added to the word editor; `patches/tips.js`: one script added to the word editor's page |
| 22 December 2026 | The "opened with Track Changes" tip isn't shown; the right-hand panel's Shape, Text Art and Mail Merge buttons are hidden; the checker's line is amber for a possible error and red for a definite one | `patches/tips.js`, `patches/clean-toolbar.css`, `patches/check-marks.js` |
| 22 December 2026 | Deleting is real, as in Google Docs: with tracked changes on, deleted, cut or typed-over words go at once for everyone instead of staying crossed out; added words are still tracked | `patches/real-deletions.js`: one file added to the word editor |
| 23 December 2026 | What is typed in a paragraph while ONLYOFFICE holds it for someone else (for up to two seconds after they press Enter there or make words bold) is kept and typed when it is free, instead of being thrown away; and a request for a lock sent right behind an empty "let go of my locks" no longer goes unanswered, which had locked the editor for ten seconds | `patches/keep-typing.js` |
| 23 December 2026 | In a document several people write, each can change only their own parts, when the app that opens the editor says which those are (`document.permissions.ownParts`, and the new plugin method `SetOwnParts`). Without that setting nothing is different | `patches/own-parts.js`: one file added to the word editor; `patches/tips.js` |
| 24 December 2026 | Two people who open the same document at the same moment: neither window thinks it is alone any more, and the first is no longer cut off after 30 seconds with "The file cannot be accessed right now" | `patches/both-here.js`: one file added to what the word editor shares with the other editors, wrapping two functions of the connection; `add-file.py` can put a file after a named one |
| 24 December 2026 | The tip in a locked part stays inside the pages in view, also when the cursor is scrolled out of it | `patches/tips.js` |
| 22 December 2026 | Fonts, themes and script caches made when the image is built, not at every start, so the service no longer restarts itself about 90 seconds after starting | `Dockerfile`: ONLYOFFICE's own scripts, run at build time |
| 22 December 2026 | Two free fonts added, so documents that use them show and print in them: Urbanist (SIL Open Font License 1.1, Copyright 2024 The Urbanist Project Authors, from its release 1.330) and Roboto (Apache License 2.0, from Ubuntu's `fonts-roboto-unhinted` package) | `fonts/urbanist/`: the font files with their licence, `OFL.txt`; `Dockerfile`: both put among the system's fonts before the font caches are made |

ONLYOFFICE's own files are used as they are, except the title and two lines in the word editor's page
(`index.html`), which load the style sheet and the two scripts, and four words in its English translation
file (`locale/en.json`). The word editor (`sdkjs/word`) is put
together again from ONLYOFFICE's public source, so its files are larger than the official ones.
