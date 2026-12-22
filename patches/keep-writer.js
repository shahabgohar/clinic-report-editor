/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 22 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, and is published under
 * the same licence as the program it extends.
 *
 * What it fixes: with tracked changes on, making part of someone's words bold (or any other
 * formatting of part of a run) split their words in two, and the split-off part was marked as
 * added just now by the person who formatted it. Now both parts keep the words' writer and time.
 * The formatting itself is still tracked as a formatting change by the person who made it.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function(window)
{
	"use strict";

	let splitRun = ParaRun.prototype.Split_Run;
	ParaRun.prototype.Split_Run = function(pos)
	{
		let newRun = splitRun.apply(this, arguments);
		if (!newRun || newRun === this)
			return newRun;

		let type = this.GetReviewType();
		let info = reviewtype_Common === type || !this.ReviewInfo ? undefined : this.ReviewInfo.Copy();
		let same = type === newRun.GetReviewType()
			&& (info ? !!newRun.ReviewInfo && info.IsEqual(newRun.ReviewInfo) : reviewtype_Common === type);
		if (!same)
			newRun.SetReviewTypeWithInfo(type, info, false);

		return newRun;
	};
})(window);
