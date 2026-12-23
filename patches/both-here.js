/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 24 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, and is published under
 * the same licence as the program it extends.
 *
 * What it fixes: two people who open the same document in the same moment. The server tells everyone who is
 * in the document each time someone comes in. Two things went wrong when that crossed with a window being let
 * in itself:
 *
 * 1. A list that reaches a window before the window has been let in is kept, and used right after: but it is
 *    older than the list the window got when it was let in, and doesn't name this window yet. So the window
 *    believed the other person had left and went on as if it were alone: it didn't show what the other wrote,
 *    and its locks were never let go, so the other person's typing in the same paragraph was thrown away. Now
 *    a kept list that doesn't name this window is skipped.
 *
 * 2. The server asks the first one in to let the document go before it lets the second one in, and waits 30
 *    seconds for the answer. The question comes with the list, and a window that knew everyone on it already
 *    didn't answer: the second person waited 30 seconds, and the first was then cut off, with "The file cannot
 *    be accessed right now", and could only read. Now a window always answers.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function()
{
	"use strict";

	// Counts only, for tests.
	let counts = AscCommon.bothHere = {skipped : 0, answered : 0};

	let init = AscCommon.CDocsCoApi.prototype.init;
	AscCommon.CDocsCoApi.prototype.init = function()
	{
		let connection = this._CoAuthoringApi, stateChanged = connection._onConnectionStateChanged,
			start = connection._onStartCoAuthoring, started = false;
		connection._onStartCoAuthoring = function()
		{
			started = true;
			return start.apply(this, arguments);
		};
		connection._onConnectionStateChanged = function(data)
		{
			let people = data && data["participants"];
			if (!this.check_state())
			{
				data["cameEarly"] = true; // kept by ONLYOFFICE, and handed to this function again
				return stateChanged.apply(this, arguments);
			}
			started = false;
			if (data && data["cameEarly"] && people && !people.some(function(person) { return person["id"] === connection._userId; }))
				counts.skipped++;
			else
				stateChanged.apply(this, arguments);
			if (data && data["waitAuth"] && !started)
			{
				counts.answered++;
				this._onStartCoAuthoring(/*isStartEvent*/false, /*isWaitAuth*/true);
			}
		};
		return init.apply(this, arguments);
	};
})();
