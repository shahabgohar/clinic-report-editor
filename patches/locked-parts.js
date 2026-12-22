/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 22 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, and is published under
 * the same licence as the program it extends.
 *
 * What it adds: typing, deleting or pressing Enter in a part a content control locks (a template's
 * heading, say) did nothing, with no word why. Now the editor tells the page, with the event
 * "asc_onReportEditorLockedPart" ({x, y} on the page for a selection, else null: the cursor), which
 * tips.js shows as a tip there. Only for the keyboard, and only when the content control's own lock
 * said no, not another person's lock.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function(window)
{
	"use strict";

	let checkingControls = false; // inside a content control's own lock check
	let refusedByControl = false; // a content control's lock said no in this check
	let typing           = 0;     // inside a key or text from the keyboard

	function whileCheckingControls(check, value)
	{
		return function()
		{
			let was = checkingControls;
			checkingControls = value;
			try
			{
				return check.apply(this, arguments);
			}
			finally
			{
				checkingControls = was;
			}
		};
	}
	// A content control's own checks, but not those of the paragraphs inside it (another person's lock).
	CBlockLevelSdt.prototype.Document_Is_SelectionLocked = whileCheckingControls(CBlockLevelSdt.prototype.Document_Is_SelectionLocked, true);
	CBlockLevelSdt.prototype.CheckContentControlEditingLock = whileCheckingControls(CBlockLevelSdt.prototype.CheckContentControlEditingLock, true);
	CInlineLevelSdt.prototype.Document_Is_SelectionLocked = whileCheckingControls(CInlineLevelSdt.prototype.Document_Is_SelectionLocked, true);
	CDocumentContent.prototype.Document_Is_SelectionLocked = whileCheckingControls(CDocumentContent.prototype.Document_Is_SelectionLocked, false);
	Paragraph.prototype.Document_Is_SelectionLocked = whileCheckingControls(Paragraph.prototype.Document_Is_SelectionLocked, false);

	let addCheckLock = CWordCollaborativeEditing.prototype.Add_CheckLock;
	CWordCollaborativeEditing.prototype.Add_CheckLock = function(item)
	{
		if (true === item && checkingControls)
			refusedByControl = true;
		return addCheckLock.apply(this, arguments);
	};

	let isLocked = CDocument.prototype.Document_Is_SelectionLocked;
	CDocument.prototype.Document_Is_SelectionLocked = function()
	{
		refusedByControl = false;
		let locked = isLocked.apply(this, arguments);
		if (true === locked && refusedByControl && typing > 0 && this.Api)
			this.Api.sendEvent("asc_onReportEditorLockedPart", endOfSelection(this));
		refusedByControl = false;
		return locked;
	};

	// Where a selection ends, on the page; null without one (the cursor shows where).
	function endOfSelection(logicDocument)
	{
		try
		{
			if (!logicDocument.IsSelectionUse() || logicDocument.IsSelectionEmpty())
				return null;
			let end = logicDocument.GetSelectionBounds().End;
			let at  = logicDocument.DrawingDocument.ConvertCoordsToCursorWR(end.X + end.W, end.Y + end.H, end.Page);
			return at && isFinite(at.X) && isFinite(at.Y) ? {"x" : at.X, "y" : at.Y} : null;
		}
		catch (error)
		{
			return null;
		}
	}

	function fromTheKeyboard(action)
	{
		return function()
		{
			typing++;
			try
			{
				return action.apply(this, arguments);
			}
			finally
			{
				typing--;
			}
		};
	}
	CDocument.prototype.OnKeyDown = fromTheKeyboard(CDocument.prototype.OnKeyDown);
	let api = window["asc_docs_api"].prototype;
	api.asc_enterText = fromTheKeyboard(api.asc_enterText);
	api.asc_correctEnterText = fromTheKeyboard(api.asc_correctEnterText);
})(window);
