/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 22 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, written for the open
 * hook points in ONLYOFFICE's own source (GetCustomMarks, GetCustomTextAnnotator), and is published
 * under the same licence as the program it extends.
 *
 * What it adds: a red wavy line under words a checker says are wrong. The line is only drawn on this
 * person's screen. Nothing is written into the document, saved, printed or sent to other people.
 *
 * A plugin sends the words with one new call, the whole list each time (an empty list clears them):
 *   Asc.plugin.executeMethod("MarkCheckedWords", [[{id, paragraphId, start, length, words, kind}]], done)
 * paragraphId is ApiParagraph.GetInternalId(). kind "possible" draws the line in amber; anything else
 * (a definite error) in red. The answer is how many lines are now drawn.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function(window)
{
	"use strict";

	const HANDLER = "report-check";

	let kinds = {}; // the kind of each line now drawn, by its id

	function Edge(mark, isStart)
	{
		this.mark  = mark;
		this.start = isStart;
	}
	Edge.prototype.getPos       = function() { return this.start ? this.mark.startPos : this.mark.endPos; };
	Edge.prototype.isStart      = function() { return this.start; };
	Edge.prototype.getHandlerId = function() { return HANDLER; };
	Edge.prototype.getRangeId   = function() { return this.mark.id; };

	function CheckMarks(logicDocument)
	{
		this.logicDocument = logicDocument;
		this.marks         = []; // {id, paragraph, startRun, startPos, endRun, endPos}
	}

	// ------------------------------------------------------------------ what the editor asks when it draws
	CheckMarks.prototype.flatRunMarks = function(runId)
	{
		let edges = [];
		this.marks.forEach(function(mark)
		{
			if (mark.startRun.GetId() === runId)
				edges.push(new Edge(mark, true));
			if (mark.endRun.GetId() === runId)
				edges.push(new Edge(mark, false));
		});
		edges.sort(function(a, b) { return a.getPos() - b.getPos() || (a.start ? 1 : 0) - (b.start ? 1 : 0); });
		return edges.length ? edges : null;
	};
	CheckMarks.prototype.getStartedMarks = function(paragraph, curPos)
	{
		return this.marks.filter(function(mark)
		{
			if (mark.paragraph !== paragraph)
				return false;
			let start = paraPos(paragraph, mark.startRun, mark.startPos);
			let end   = paraPos(paragraph, mark.endRun, mark.endPos);
			return start && end && start.Compare(curPos) < 0 && end.Compare(curPos) > 0;
		}).map(function(mark) { return new Edge(mark, true); });
	};
	function paraPos(paragraph, run, inRunPos)
	{
		let pos = paragraph.GetPosByElement(run);
		if (pos)
			pos.Update(inRunPos, pos.GetDepth() + 1);
		return pos;
	}

	// ------------------------------------------------------- keeping the lines in place while people type
	CheckMarks.prototype.onAddToRun = function(runId, pos, count)
	{
		this.marks.forEach(function(mark)
		{
			if (mark.startRun.GetId() === runId && mark.startPos >= pos)
				mark.startPos += count;
			if (mark.endRun.GetId() === runId && mark.endPos > pos)
				mark.endPos += count;
		});
	};
	CheckMarks.prototype.onRemoveFromRun = function(runId, pos, count)
	{
		function move(at) { return at >= pos + count ? at - count : Math.min(at, pos); }
		this.marks.forEach(function(mark)
		{
			if (mark.startRun.GetId() === runId)
				mark.startPos = move(mark.startPos);
			if (mark.endRun.GetId() === runId)
				mark.endPos = move(mark.endPos);
		});
		this.marks = this.marks.filter(function(mark)
		{
			return mark.startRun !== mark.endRun || mark.startPos < mark.endPos;
		});
	};
	CheckMarks.prototype.onSplitRun = function(runId, pos, nextRunId)
	{
		let next = AscCommon.g_oTableId.GetById(nextRunId);
		if (!next)
			return;
		this.marks.forEach(function(mark)
		{
			if (mark.startRun.GetId() === runId && mark.startPos >= pos)
			{
				mark.startRun = next;
				mark.startPos -= pos;
			}
			if (mark.endRun.GetId() === runId && mark.endPos > pos)
			{
				mark.endRun = next;
				mark.endPos -= pos;
			}
		});
	};
	CheckMarks.prototype.onConcatRun = function(runId, pos, nextRunId)
	{
		let run = AscCommon.g_oTableId.GetById(runId);
		if (!run)
			return;
		this.marks.forEach(function(mark)
		{
			if (mark.startRun.GetId() === nextRunId)
			{
				mark.startRun = run;
				mark.startPos += pos;
			}
			if (mark.endRun.GetId() === nextRunId)
			{
				mark.endRun = run;
				mark.endPos += pos;
			}
		});
	};
	CheckMarks.prototype.onCurrentParagraph = function() {};
	CheckMarks.prototype.onClick = function() {};

	// ------------------------------------------------------------------------------- what a plugin sends
	// items: [{id, paragraphId, start, length, words}], the whole list each time. "start" counts the
	// characters of the paragraph as it reads now, leaving out words deleted with tracking on.
	CheckMarks.prototype.set = function(items)
	{
		let changed = [];
		function touch(paragraph) { if (changed.indexOf(paragraph) < 0) changed.push(paragraph); }
		this.marks.forEach(function(mark) { touch(mark.paragraph); });

		let marks = [];
		(items || []).forEach(function(item)
		{
			let paragraph = AscCommon.g_oTableId.GetById(item["paragraphId"]);
			if (!paragraph || !paragraph.CheckRunContent)
				return;

			let text = "", at = [];
			paragraph.CheckRunContent(function(run)
			{
				if (reviewtype_Remove === run.GetReviewType())
					return false;
				for (let pos = 0; pos < run.Content.length; ++pos)
				{
					let element = run.Content[pos], chars = "";
					if (element.IsText && element.IsText())
						chars = String.fromCodePoint(element.GetCodePoint());
					else if (element.IsSpace && element.IsSpace())
						chars = " ";
					else if (element.IsTab && element.IsTab())
						chars = "\t";
					for (let i = 0; i < chars.length; ++i)
					{
						text += chars[i];
						at.push({run : run, pos : pos});
					}
				}
				return false;
			});

			let words = String(item["words"] || ""), start = item["start"];
			if (text.substr(start, words.length) !== words)
				start = text.indexOf(words);
			if (!words || start < 0)
				return;

			let first = at[start], last = at[start + words.length - 1];
			marks.push({
				id : String(item["id"]), paragraph : paragraph, kind : String(item["kind"] || ""),
				startRun : first.run, startPos : first.pos,
				endRun : last.run, endPos : last.pos + 1
			});
			touch(paragraph);
		});

		this.marks = marks;
		kinds = {};
		marks.forEach(function(mark) { kinds[mark.id] = mark.kind; });
		changed.forEach(function(paragraph) { paragraph.ReDraw(); });
		return marks.length;
	};

	// ------------------------------------------------------------------- joining ONLYOFFICE's hook points
	CDocument.prototype.InitCustomTextAnnotator = function() { this.ReportCheckMarks = new CheckMarks(this); };
	CDocument.prototype.GetCustomTextAnnotator  = function() { return this.ReportCheckMarks || null; };
	CDocument.prototype.GetCustomMarks          = function() { return this.ReportCheckMarks || null; };

	const COLOURS = {possible : [217, 119, 6], definite : [217, 45, 32]};
	function colourOf(rangeId)
	{
		return COLOURS[kinds[rangeId]] || COLOURS.definite;
	}

	let drawOther = AscCommon.CGraphics.prototype.drawCustomRange;
	AscCommon.CGraphics.prototype.drawCustomRange = function(handlerId, rangeId, x0, y0, w, h, baseLine)
	{
		if (handlerId !== HANDLER)
			return drawOther.apply(this, arguments);

		let grid = this.GetIntegerGrid();
		if (grid)
			this.SetIntegerGrid(false);

		let y = baseLine + 0.65, step = 0.6, wave = 0.55, up = false, colour = colourOf(rangeId);
		this.p_color(colour[0], colour[1], colour[2], 255);
		this.p_width(330);
		this._s();
		this._m(x0, y);
		for (let x = x0 + step; x < x0 + w + step / 2; x += step)
		{
			up = !up;
			this._l(Math.min(x, x0 + w), up ? y + wave : y);
		}
		this.ds();
		this._e();

		if (grid)
			this.SetIntegerGrid(true);
	};

	window["asc_docs_api"].prototype["pluginMethod_MarkCheckedWords"] = function(items)
	{
		let logicDocument = this.WordControl && this.WordControl.m_oLogicDocument;
		let marks         = logicDocument && logicDocument.GetCustomMarks();
		return marks ? marks.set(items) : 0;
	};
})(window);
