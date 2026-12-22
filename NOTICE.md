# Modified version of ONLYOFFICE Docs

This is a modified version of ONLYOFFICE Docs Community Edition 10.0.0 (build 169). It is based on
the original ONLYOFFICE software developed by Ascensio System SIA, and was modified on 22 December
2026. It is not the original software, and Ascensio System SIA has not approved or endorsed it.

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
| 22 December 2026 | Fonts, themes and script caches made when the image is built, not at every start, so the service no longer restarts itself about 90 seconds after starting | `Dockerfile`: ONLYOFFICE's own scripts, run at build time |

ONLYOFFICE's own files are used as they are, except the title and two lines in the word editor's page
(`index.html`), which load the style sheet and the script, and four words in its English translation
file (`locale/en.json`). The word editor (`sdkjs/word`) is put
together again from ONLYOFFICE's public source, so its files are larger than the official ones.
