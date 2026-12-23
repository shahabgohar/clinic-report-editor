/* Modification of ONLYOFFICE Docs 10.0.0 (web-apps), 22 to 24 December 2026. SPDX-License-Identifier: AGPL-3.0-only
 *
 * The notices ONLYOFFICE's licence and trademark policy ask a modified version to show: who made the
 * original, that this copy is modified and when, the licence, where to get this copy's source, and
 * whose trademark ONLYOFFICE is. They are in the bar at the bottom and in About. Also the editor's
 * own name in place of the ONLYOFFICE logo. */
(function () {
  "use strict";
  // Change these with every release.
  var NAME = "Report editor";
  var BASED_ON = "ONLYOFFICE Docs 10.0.0";
  var MODIFIED_ON = "between 22 and 24 December 2026";
  var SOURCE = "../../../modified-source/index.html";

  var WORDS = '<h2 id="report-editor-title">' + NAME + "</h2>" +
    "<p>This is a modified version of " + BASED_ON + ". It is based on the original ONLYOFFICE software developed by Ascensio System SIA, and was modified " + MODIFIED_ON + ". It is not the original software, and Ascensio System SIA has not approved or endorsed it.</p>" +
    "<p>It is free software under the GNU Affero General Public License, version 3, with ONLYOFFICE's additional terms. It comes with no warranty.</p>" +
    '<p><a href="' + SOURCE + '" target="_blank" rel="noopener">The licence, and the source code of this version</a></p>' +
    "<p>ONLYOFFICE is a trademark of Ascensio System SIA.</p>";

  function openDialog() {
    // The browser's own dialog: it closes on Escape, keeps the keyboard inside and gives it back after.
    var box = document.createElement("dialog");
    box.className = "report-editor-dialog";
    box.setAttribute("aria-labelledby", "report-editor-title");
    box.innerHTML = "<div>" + WORDS + '<button type="button" autofocus>Close</button></div>';
    box.addEventListener("click", function (e) { if (e.target === box || e.target.tagName === "BUTTON") box.close(); });
    box.addEventListener("keydown", function (e) { e.stopPropagation(); });   // keys here never reach the report
    box.addEventListener("close", function () { box.remove(); });
    document.body.appendChild(box);
    box.showModal();
  }

  function place() {
    var logo = document.getElementById("header-logo");
    if (logo && !document.querySelector(".report-editor-name")) {
      var name = document.createElement("span");
      name.className = "report-editor-name";
      name.textContent = NAME;
      logo.parentNode.appendChild(name);
    }
    var bar = document.querySelector("#statusbar .statusbar");
    if (bar && !document.getElementById("report-editor-notice")) {
      var group = document.createElement("div");
      group.className = "status-group";
      group.innerHTML = '<label id="report-editor-notice" class="status-label" role="button" tabindex="0">Modified version, based on ONLYOFFICE</label>';
      bar.insertBefore(group, bar.querySelectorAll(".status-group")[1] || null);
      group.firstChild.addEventListener("click", openDialog);
      group.firstChild.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDialog(); } });
    }
    var about = document.getElementById("id-about-licensor-logo");
    if (about && !document.querySelector(".report-editor-about")) {
      var box = document.createElement("div");
      box.className = "report-editor-about";
      box.innerHTML = WORDS.replace(' id="report-editor-title"', "");
      about.parentNode.insertBefore(box, about);
    }
  }

  // Quickly until it shows, then now and then, in case ONLYOFFICE draws its bars again.
  (function again() { place(); setTimeout(again, document.getElementById("report-editor-notice") ? 2000 : 100); })();
  document.addEventListener("click", function () { setTimeout(place, 50); }, true);
})();
