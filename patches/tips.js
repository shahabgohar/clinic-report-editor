/* Modification of ONLYOFFICE Docs 10.0.0 (web-apps), 22 and 24 December 2026. SPDX-License-Identifier: AGPL-3.0-only
 *
 * Two tips in ONLYOFFICE's own tip style. The "opened with Track Changes" tip isn't shown: in this
 * editor changes are always tracked. And typing in a locked part (the word editor's event
 * "asc_onReportEditorLockedPart", from locked-parts.js and own-parts.js) shows a tip by the cursor for a few
 * seconds, inside the part of the pages in view even when the cursor is scrolled out of it. */
(function () {
  "use strict";
  var LOCKED = "This part comes from the template, so it can't be changed here.";

  try { localStorage.setItem("de-track-changes-tip", "1"); } catch (e) { /* private browsing: the tip shows */ }

  var tip = null, timer = null;
  // Where the tip hangs: at the cursor, or at the end of a selection (point, in the word editor's own area,
  // #editor_sdk). With room for the tip itself, about 330 by 80.
  function anchorAt(point) {
    var area = document.getElementById("editor_sdk"), cursor = document.getElementById("id_target_cursor");
    if (!area) return cursor;
    var box = area.getBoundingClientRect(), at = cursor && cursor.getBoundingClientRect();
    var x = point ? box.left + point.x : at ? at.left : box.left, y = point ? box.top + point.y : at ? at.top : box.top;
    var inX = Math.max(box.left + 8, Math.min(x, box.right - 330)), inY = Math.max(box.top + 8, Math.min(y, box.bottom - 80));
    if (!point && inX === x && inY === y) return cursor;
    var anchor = document.getElementById("report-editor-tip-anchor");
    if (!anchor) {
      anchor = document.createElement("div");
      anchor.id = "report-editor-tip-anchor";
      anchor.style.cssText = "position:fixed;width:1px;height:1px;pointer-events:none";
      document.body.appendChild(anchor);
    }
    anchor.style.left = inX + "px";
    anchor.style.top = inY + "px";
    return anchor;
  }
  // note: what to say instead, from own-parts.js (whose part this is).
  function showLocked(point, note) {
    var text = note || LOCKED;
    var target = anchorAt(point && isFinite(point.x) && isFinite(point.y) ? point : null);
    if (!target || !window.Common || !Common.UI || !Common.UI.SynchronizeTip || !window.$) return;
    if (!tip) {
      tip = new Common.UI.SynchronizeTip({ target: $(target), text: text, placement: "bottom-right", showLink: false, extCls: "report-editor-locked-tip" });
      tip.on("closeclick", function () { tip.hide(); });
    } else if (tip.cmpEl) tip.setText(text);
    tip.target = $(target); // shown where the typing was, each time
    tip.show();
    clearTimeout(timer);
    timer = setTimeout(function () { tip.hide(); }, 4000);
  }

  (function listen() {
    var api = window.Asc && window.Asc.editor;
    if (api && api.asc_registerCallback) api.asc_registerCallback("asc_onReportEditorLockedPart", showLocked);
    else setTimeout(listen, 200);
  })();
})();
