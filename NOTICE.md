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

ONLYOFFICE's own files are used as they are, except the title and two lines in the word editor's page
(`index.html`), which load the style sheet and the script. The word editor (`sdkjs/word`) is put
together again from ONLYOFFICE's public source, so its files are larger than the official ones.
