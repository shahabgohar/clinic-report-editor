# Report editor

A modified version of ONLYOFFICE Docs Community Edition, for writing clinical reports in a web app.
Small patches on one fixed official version. `NOTICE.md` lists them with their dates.

## Build and run

```
docker build -t clinic-report-editor:10.0.0.1-1 .
docker run -d -p 127.0.0.1:8080:80 -e JWT_ENABLED=true -e JWT_SECRET=... clinic-report-editor:10.0.0.1-1
```

It takes the same settings and the same API calls as the official image. Only the word editor is
changed; the spreadsheet, presentation, PDF and form editors inside the image are ONLYOFFICE's own.

Besides ONLYOFFICE's own fonts it has Urbanist (`fonts/urbanist/`, SIL Open Font License 1.1, its licence
beside it) and Roboto (Ubuntu's package, Apache License 2.0), which the clinic's templates use.
The fonts are set up when the image is built, so it is ready in seconds. If you mount extra fonts into
`/var/www/onlyoffice/Data/custom-fonts`, start it with `-e GENERATE_FONTS=true` to set them up again
(the service then restarts itself once, about 90 seconds after starting).

## The red line, for plugins

```js
Asc.plugin.executeMethod("MarkCheckedWords", [[
  { id: "1", paragraphId: "0_42", start: 14, length: 2, words: "32", kind: "definite" }
]], function (count) { /* how many lines are drawn */ });
```

Send the whole list each time; an empty list clears it. `kind` "possible" draws the line in amber,
anything else in red. `paragraphId` is `ApiParagraph.GetInternalId()`.
`start` counts the paragraph's characters as it reads now, without words deleted while changes are
tracked. The line shows on that person's screen only: it isn't saved, printed or sent to anyone.

## Deleting is real

With tracked changes on, ONLYOFFICE keeps deleted words on the page, crossed out, until someone accepts
the deletion. This copy deletes them at once, as Google Docs does; added words are still tracked, so
each word keeps its writer. Keep earlier versions of the document if the deleted words matter.

## A tip in locked parts

Typing in a part a content control locks (`sdtContentLocked` or `contentLocked`) shows "This part comes
from the template, so it can't be changed here." by the cursor for four seconds.

## Each writes only their own parts

In a document several people write, the app that opens the editor can say which parts each may change, in
the signed settings:

```js
document.permissions.ownParts = {
  startTag: "part:",                    // a part starts at a content control whose tag starts with this
  own: ["intro", "results"],            // the rest of the tag: the parts this person may change
  notes: { summary: "Kit writes this part." }  // what the tip says in the others (optional)
};
```

and again while the document is open, when a part changes hands:

```js
Asc.plugin.executeMethod("SetOwnParts", [{ startTag, own, notes }], done);
```

Everything else can be read, searched, copied and commented on, but not changed. A plugin that lists
`onReportEditorOthersChange` in its events is told when someone else's change arrives in one of this
person's parts: `{ from, part }`. The lock runs in the person's browser, so it stops mistakes, not someone
who changes the page's own code: check each saved file as well. Without `ownParts` nothing is different,
and with one that can't be read nothing can be changed.

## Black text while writing

With tracked changes on, set `editorConfig.customization.review.reviewDisplay` to `"simple"`: everyone's
words are then drawn in black ("Black text" in the Display Mode menu), and "Who wrote what" (Markup)
shows each writer's colour. A person's own choice in that menu is remembered by their browser.

## Moving to a new ONLYOFFICE version

Change the three version lines at the top of the `Dockerfile` and the version in `patches/notice.js`,
`NOTICE.md` and `source-page/index.html`, build, and test. The build stops if a patch is missing.

## Licence

GNU AGPL version 3 with ONLYOFFICE's additional terms (`LICENSE.txt`). ONLYOFFICE is a trademark of
Ascensio System SIA. This version is not made, approved or endorsed by Ascensio System SIA.
