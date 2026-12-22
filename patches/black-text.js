/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 22 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, and is published under
 * the same licence as the program it extends.
 *
 * What it changes: with tracked changes on, ONLYOFFICE draws every word someone added in that
 * writer's colour, underlined, in every view people can type in. Now, in the Simple Markup view
 * (Collaboration > Display Mode), added words are drawn like the rest of the text: in the colour the
 * text has (black, usually), with no underline, and list numbers and paragraph marks of added lines
 * the same. The Markup view still shows each writer's colour. Only the drawing on screen changes:
 * the document still records who wrote what, and nothing is accepted or rejected.
 *
 * Words someone deleted still show crossed out in the Simple Markup view, as before.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function(window)
{
	"use strict";

	function inSimpleMarkup(paragraph)
	{
		let logicDocument = paragraph && paragraph.GetLogicDocument ? paragraph.GetLogicDocument() : null;
		return !!(logicDocument && logicDocument.IsSimpleMarkupInReview && logicDocument.IsSimpleMarkupInReview());
	}

	// Runs draw() while item (a run or a paragraph) reads as ordinary text, if it is text someone added.
	function asOrdinaryText(item, draw)
	{
		if (!item || reviewtype_Add !== item.GetReviewType())
			return draw();

		item.GetReviewType = function() { return reviewtype_Common; };
		try
		{
			return draw();
		}
		finally
		{
			delete item.GetReviewType;
		}
	}

	// The letters' colour (and a paragraph mark drawn because it was added).
	let handleRun = AscWord.ParagraphContentDrawState.prototype.handleRun;
	AscWord.ParagraphContentDrawState.prototype.handleRun = function(run)
	{
		if (this.run === run || !inSimpleMarkup(this.Paragraph))
			return handleRun.call(this, run);

		let state = this;
		return asOrdinaryText(run, function() { return handleRun.call(state, run); });
	};

	// The number of a list item on an added line.
	let handleNumbering = AscWord.ParagraphContentDrawState.prototype.handleNumbering;
	AscWord.ParagraphContentDrawState.prototype.handleNumbering = function()
	{
		if (!inSimpleMarkup(this.Paragraph))
			return handleNumbering.apply(this, arguments);

		let state = this, args = arguments;
		return asOrdinaryText(this.Paragraph, function() { return handleNumbering.apply(state, args); });
	};

	// The underline under added words, and the mark beside changed formatting.
	let updateReviewState = AscWord.ParagraphLineDrawState.prototype.updateReviewState;
	AscWord.ParagraphLineDrawState.prototype.updateReviewState = function(run)
	{
		updateReviewState.call(this, run);
		if (inSimpleMarkup(this.Paragraph))
		{
			this.reviewAdd     = false;
			this.reviewPrColor = null;
		}
	};

	// Both views are views people type in, so ONLYOFFICE doesn't draw the pages again on a switch.
	let setDisplayModeInReview = CDocument.prototype.SetDisplayModeInReview;
	CDocument.prototype.SetDisplayModeInReview = function()
	{
		let before = this.GetDisplayModeInReview();
		let result = setDisplayModeInReview.apply(this, arguments);
		let after  = this.GetDisplayModeInReview();
		let simple = Asc.c_oAscDisplayModeInReview.Simple;
		if (before !== after && (simple === before || simple === after) && this.DrawingDocument)
		{
			this.DrawingDocument.ClearCachePages();
			this.DrawingDocument.FirePaint();
		}
		return result;
	};
})(window);
