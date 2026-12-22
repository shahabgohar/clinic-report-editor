/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 22 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, and is published under
 * the same licence as the program it extends.
 *
 * What it changes: with tracked changes on, words someone deleted stayed on the page, crossed out,
 * until someone accepted the deletion. Now deleting is real, as in Google Docs: the words go at once,
 * for everyone, whether they are deleted, cut or typed over. Added words are still tracked, so each
 * word keeps its writer. The app around this editor keeps saved versions, which still have the
 * deleted words, and Undo brings them back.
 *
 * How: while ONLYOFFICE removes content, it is told that changes aren't tracked.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function(window)
{
	"use strict";

	let removing = 0;
	function whileRemoving(remove)
	{
		return function()
		{
			removing++;
			try
			{
				return remove.apply(this, arguments);
			}
			finally
			{
				removing--;
			}
		};
	}
	CDocumentContentBase.prototype.private_Remove = whileRemoving(CDocumentContentBase.prototype.private_Remove);
	Paragraph.prototype.Remove                    = whileRemoving(Paragraph.prototype.Remove);
	ParaRun.prototype.Remove                      = whileRemoving(ParaRun.prototype.Remove);

	let isTrackRevisions = CDocument.prototype.IsTrackRevisions;
	CDocument.prototype.IsTrackRevisions = function()
	{
		return removing > 0 ? false : isTrackRevisions.apply(this, arguments);
	};
})(window);
