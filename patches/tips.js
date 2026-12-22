/* Modification of ONLYOFFICE Docs 10.0.0 (web-apps), 22 December 2026. SPDX-License-Identifier: AGPL-3.0-only
 *
 * Two tips in ONLYOFFICE's own tip style. The "opened with Track Changes" tip isn't shown: in this
 * editor changes are always tracked. And typing in a locked part (the word editor's event
 * "asc_onReportEditorLockedPart", from locked-parts.js) shows a tip by the cursor for a few seconds. */
(function () {
  "use strict";
  var LOCKED = "This part comes from the template, so it can't be changed here.";

  try { localStorage.setItem("de-track-changes-tip", "1"); } catch (e) { /* private browsing: the tip shows */ }

  var tip = null, timer = null;
  // A point to show the tip at: the end of a selection, in the word editor's own area (#editor_sdk).
  function anchorAt(point) {
    var area = document.getElementById("editor_sdk"), box = area ? area.getBoundingClientRect() : { left: 0, top: 0 };
    var anchor = document.getElementById("report-editor-tip-anchor");
    if (!anchor) {
      anchor = document.createElement("div");
      anchor.id = "report-editor-tip-anchor";
      anchor.style.cssText = "position:fixed;width:1px;height:1px;pointer-events:none";
      document.body.appendChild(anchor);
    }
    anchor.style.left = (box.left + point.x) + "px";
    anchor.style.top = (box.top + point.y) + "px";
    return anchor;
  }
  function showLocked(point) {
    var target = point && isFinite(point.x) && isFinite(point.y) ? anchorAt(point) : document.getElementById("id_target_cursor");
    if (!target || !window.Common || !Common.UI || !Common.UI.SynchronizeTip || !window.$) return;
    if (!tip) {
      tip = new Common.UI.SynchronizeTip({ target: $(target), text: LOCKED, placement: "bottom-right", showLink: false, extCls: "report-editor-locked-tip" });
      tip.on("closeclick", function () { tip.hide(); });
    }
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
