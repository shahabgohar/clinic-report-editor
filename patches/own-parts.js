/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 23 and 24 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, and is published under
 * the same licence as the program it extends.
 *
 * What it adds: in a document several people write, each can change only their own parts. The app that
 * opens the editor says which parts are this person's, in the signed settings (document.permissions):
 *
 *   "ownParts": {
 *     "startTag": "part:",                          a part starts at a content control in the body whose tag
 *                                                   starts with this, and ends where the next one starts
 *     "own": ["intro", "results"],                  the parts (the rest of that tag) this person may change
 *     "notes": {"summary": "Kit writes this part."} what the tip says in each of the others (optional)
 *   }
 *
 * and can say it again while the document is open, when a part changes hands, with one new call:
 *   Asc.plugin.executeMethod("SetOwnParts", [{startTag, own, notes}], done)
 *
 * All the rest can be read, searched, copied and commented on, but not changed: the other parts, where a
 * part starts, whatever stands before the first part, page headers and footers, page setup, the styles in
 * use, and a list's numbering when another part uses it too. A footnote is in the part its mark is in.
 * Without "ownParts" nothing is different; with "ownParts" that can't be read, nothing can be changed.
 *
 * It tells the page and the app two things:
 *   - a change was refused: the page's event "asc_onReportEditorLockedPart" (where, note), which tips.js shows;
 *   - someone else's change came into a part of this person's: "asc_onReportEditorOthersChange" (who, part),
 *     and "onReportEditorOthersChange" ({"from", "part"}) for a plugin that lists it in its "events".
 * And it draws a thin line beside the parts this person may change, on their screen only.
 *
 * How, twice over, and a watch:
 *   1. Before: every action asks ONLYOFFICE's own question first ("is what I'm about to change locked?").
 *      Here a paragraph, table or content control outside the person's parts answers yes, so the action
 *      doesn't start, the toolbar greys out in those parts, and "Replace all" passes over them.
 *   2. After: every change an action makes goes through the editor's change history. One that touches
 *      anything outside the person's parts makes the whole action be taken back before anyone sees it.
 *      This catches what the first question misses.
 *   3. Watching: what comes in from the others is looked at too. Nothing of it is refused, since everyone's
 *      document must stay the same, but the app is told when it is in a part of this person's.
 *
 * It runs in the person's browser, so it stops mistakes and shortcuts, not someone who changes the page's
 * own code: the app should also check each saved file for changes outside a person's parts.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function(window)
{
	"use strict";

	let told      = null; // what a plugin said last; until then the signed settings count
	let settings  = null; // the signed settings as read, and what they were read from
	let readFrom  = null;
	let comments  = 0;    // inside adding a comment, which may be on any part
	let refusedAt = null; // the part that said no in the check going on now: {note}

	// Counts only, for tests: never what is written.
	let counts = AscWord.ownParts = {refused : 0, takenBack : 0, undone : 0, last : "", arrived : 0, arrivedLast : ""};

	function read(value)
	{
		let own = {};
		(value && Array.isArray(value["own"]) ? value["own"] : []).forEach(function(key) { own[String(key)] = true; });
		return {
			startTag : value && value["startTag"] ? String(value["startTag"]) : null,
			own      : own,
			notes    : value && value["notes"] || {}
		};
	}
	function settingsOf(logicDocument)
	{
		if (told)
			return told;

		let api         = logicDocument && logicDocument.Api;
		let permissions = api && api.DocInfo && api.DocInfo.asc_getPermissions();
		let value       = permissions ? permissions["ownParts"] : undefined;
		if (value !== readFrom)
		{
			readFrom = value;
			settings = undefined === value || null === value ? null : read(value);
		}
		return settings;
	}

	// ----------------------------------------------------------------------- which part something is in
	// The part the body's element at this place is in, or null before the first part.
	function partAt(logicDocument, index)
	{
		let startTag = settingsOf(logicDocument).startTag;
		for (let i = Math.min(index, logicDocument.Content.length - 1); startTag && i >= 0; --i)
		{
			let element = logicDocument.Content[i];
			let tag     = element instanceof CBlockLevelSdt ? element.GetTag() : null;
			if (tag && 0 === String(tag).indexOf(startTag))
				return {key : String(tag).slice(startTag.length), isStart : i === index};
		}
		return null;
	}
	// null when the element at this place may be changed, else {note}. After: something put right after it.
	function refusalAt(logicDocument, index, isAfter)
	{
		let part = partAt(logicDocument, index), current = settingsOf(logicDocument);
		if (part && true === current.own[part.key] && (isAfter || !part.isStart))
			return null;
		return {note : part && !current.own[part.key] ? String(current.notes[part.key] || "") : ""};
	}
	// Where something is: its place in the body, null elsewhere in the document (a header or footer), or
	// undefined when it isn't in the document now (just made, or taken out). A footnote is where its mark is.
	function placeOf(logicDocument, object)
	{
		for (let step = 0; object && step < 30; ++step)
		{
			if (object === logicDocument)
				return null;
			let position = object.GetDocumentPositionFromObject ? object.GetDocumentPositionFromObject() : [];
			let footnote = position.length && position[0].Class instanceof AscWord.FootEndnote ? position[0].Class : object;
			if (footnote instanceof AscWord.FootEndnote)
			{
				object = footnote.GetRef() ? footnote.GetRef().GetRun() : null;
				continue;
			}
			if (object.IsUseInDocument && object.GetDocumentPositionFromObject)
			{
				if (!object.IsUseInDocument())
					return undefined;
				return position.length && position[0].Class === logicDocument ? position[0].Position : null;
			}
			object = object.group || object.parent || object.Parent;
		}
		return undefined;
	}
	function refusalOf(logicDocument, object)
	{
		let place = placeOf(logicDocument, object);
		if (undefined === place)
			return null;
		return null === place ? {note : ""} : refusalAt(logicDocument, place, false);
	}

	// May this person write where the cursor is? For keep-typing.js, which waits only where they may.
	AscWord.mayWriteHere = function(logicDocument)
	{
		return !settingsOf(logicDocument) || !refusalOf(logicDocument, logicDocument.GetCurrentParagraph());
	};

	// ------------------------------------------------------------------ 1. before: ONLYOFFICE's own question
	function askingFirst(prototype)
	{
		let isLocked = prototype.Document_Is_SelectionLocked;
		prototype.Document_Is_SelectionLocked = function()
		{
			let logicDocument = this.GetLogicDocument();
			if (!comments && logicDocument && settingsOf(logicDocument))
			{
				let refusal = refusalOf(logicDocument, this);
				if (refusal)
				{
					refusedAt = refusedAt && refusedAt.note ? refusedAt : refusal;
					AscCommon.CollaborativeEditing.Add_CheckLock(true);
				}
			}
			return isLocked.apply(this, arguments);
		};
	}
	askingFirst(Paragraph.prototype);
	askingFirst(CTable.prototype);
	askingFirst(CBlockLevelSdt.prototype);

	// Kinds of change to the whole document, never to one part.
	const WHOLE_DOCUMENT = [
		AscCommon.changestype_Document_SectPr, AscCommon.changestype_Document_Styles, AscCommon.changestype_HdrFtr,
		AscCommon.changestype_ColorScheme, AscCommon.changestype_Document_Settings, AscCommon.changestype_DocumentProtection
	];
	let checkSelection = CDocument.prototype.private_DocumentIsSelectionLocked;
	CDocument.prototype.private_DocumentIsSelectionLocked = function(checkType)
	{
		if (!comments && AscCommon.changestype_None !== checkType && settingsOf(this))
		{
			let where = this.GetDocPosType(), refusal = null;
			if (WHOLE_DOCUMENT.indexOf(checkType) >= 0 || docpostype_HdrFtr === where)
			{
				refusal = {note : ""};
			}
			else if (docpostype_DrawingObjects === where)
			{
				let me = this;
				this.DrawingObjects.selectedObjects.forEach(function(object)
				{
					refusal = refusal || refusalOf(me, object.parent);
				});
			}
			if (refusal)
			{
				refusedAt = refusedAt && refusedAt.note ? refusedAt : refusal;
				AscCommon.CollaborativeEditing.Add_CheckLock(true);
			}
		}
		return checkSelection.apply(this, arguments);
	};

	let isSelectionLocked = CDocument.prototype.Document_Is_SelectionLocked;
	CDocument.prototype.Document_Is_SelectionLocked = function()
	{
		refusedAt  = null;
		let locked = isSelectionLocked.apply(this, arguments), refusal = refusedAt;
		refusedAt  = null;
		if (true === locked && refusal)
		{
			counts.refused++;
			tell(this, refusal);
		}
		return locked;
	};

	// The boxes in the other parts read as locked, so the toolbar and the menus grey out there.
	let lockOf      = CBlockLevelSdt.prototype.GetContentControlLock;
	let canBeEdited = CBlockLevelSdt.prototype.CanBeEdited;
	function isOthers(control)
	{
		let logicDocument = control.GetLogicDocument();
		return !comments && !!logicDocument && !!settingsOf(logicDocument) && !!refusalOf(logicDocument, control);
	}
	CBlockLevelSdt.prototype.GetContentControlLock = function()
	{
		return isOthers(this) ? c_oAscSdtLockType.SdtContentLocked : lockOf.apply(this, arguments);
	};
	CBlockLevelSdt.prototype.CanBeEdited = function()
	{
		return isOthers(this) ? false : canBeEdited.apply(this, arguments);
	};

	// Adding a comment asks as if it changed the text; it may be on any part.
	let api        = window["asc_docs_api"].prototype;
	let addComment = api.asc_addComment;
	api.asc_addComment = api["asc_addComment"] = function()
	{
		comments++;
		try
		{
			return addComment.apply(this, arguments);
		}
		finally
		{
			comments--;
		}
	};

	// A plugin's paste that is refused leaves ONLYOFFICE waiting for its end, with typing blocked everywhere:
	// a refused paste ends the wait as a finished one does.
	let pasteData = api.asc_PasteData;
	api.asc_PasteData = api["asc_PasteData"] = function(format, data1, data2, text, useCurrentPoint, callback, checkLocks, rejectCallback)
	{
		return pasteData.call(this, format, data1, data2, text, useCurrentPoint, callback, checkLocks, rejectCallback || callback);
	};

	// -------------------------------------------------------------- 2. after: every change, as it is noted
	const ABOUT_COMMENTS = [
		AscDFH.historydescription_Document_AddComment, AscDFH.historydescription_Document_RemoveComment,
		AscDFH.historydescription_Document_ChangeComment, AscDFH.historydescription_Document_RemoveAllComments,
		AscDFH.historydescription_Document_ResolveAllComments
	];
	const OF_THE_BOX_ITSELF = [
		CChangesSdtPrTag, CChangesSdtPrLock, CChangesSdtPrId, CChangesSdtPrAlias, CChangesSdtPrLabel, CChangesSdtPrDocPartObj
	];

	// null when this change may be made (or undone), else {note}. made: ids of what this action made itself.
	function refusalOfChange(logicDocument, change, made, isUndo)
	{
		let object = change.GetClass ? change.GetClass() : null;
		if (!object || object === AscCommon.g_oTableId || object instanceof AscCommon.CComments || object instanceof AscCommon.CComment)
			return null;

		if (object === logicDocument)
		{
			let isIn = change instanceof CChangesDocumentAddItem, isOut = change instanceof CChangesDocumentRemoveItem;
			if (!isIn && !isOut)
				return {note : ""};
			if (isIn !== !!isUndo) // something put in here (or put back): it belongs to the part before it
				return change.Pos > 0 ? refusalAt(logicDocument, change.Pos - 1, true) : {note : ""};
			return change.Items.reduce(function(refusal, item) { return refusal || refusalOf(logicDocument, item); }, null);
		}
		if (object.Get_Id && true === made[object.Get_Id()])
			return null;

		if (object instanceof CStyles)
			return change instanceof CChangesStylesAdd ? null : {note : ""};
		if (object instanceof AscWord.CNum || object instanceof AscWord.CAbstractNum)
			return refusalOfList(logicDocument, object);
		if (object instanceof CBlockLevelSdt && OF_THE_BOX_ITSELF.some(function(kind) { return change instanceof kind; }))
			return undefined === placeOf(logicDocument, object) ? null : {note : ""};

		let place = placeOf(logicDocument, object);
		if (undefined !== place)
			return null === place ? {note : ""} : refusalAt(logicDocument, place, false);

		// Not in the text: a paragraph, table or picture just made or taken out changes nothing by itself.
		// Anything else is the whole document's: page setup, a style, the theme, the document's own details.
		return object.IsUseInDocument || isLoose(object) ? null : {note : ""};
	}
	// Drawing details whose picture isn't in the document (yet).
	function isLoose(object)
	{
		for (let step = 0; object && step < 30; ++step)
		{
			if (object.IsUseInDocument)
				return true;
			object = object.group || object.parent || object.Parent;
		}
		return false;
	}
	// A list may be changed when only this person's parts use it.
	function refusalOfList(logicDocument, object)
	{
		let numbering = logicDocument.GetNumbering();
		let nums      = object instanceof AscWord.CNum ? [object] : numbering.GetAllNumsByAbstractNum(object);
		let refusal   = null;
		nums.forEach(function(num)
		{
			let numId = "string" === typeof num ? num : num.GetId();
			logicDocument.GetAllParagraphsByNumbering(new AscWord.NumPr(numId, null)).forEach(function(paragraph)
			{
				refusal = refusal || refusalOf(logicDocument, paragraph);
			});
		});
		return refusal;
	}

	let addChange = AscCommon.CHistory.prototype.Add;
	AscCommon.CHistory.prototype.Add = function(change)
	{
		let logicDocument = this.Document;
		if (change && logicDocument instanceof CDocument && this.CanAddChanges() && logicDocument.IsActionStarted())
		{
			let action = logicDocument.Action;
			if (change instanceof AscCommon.CChangesTableIdAdd)
				action.madeHere[change.Id] = true;
			else if (!action.othersPart && settingsOf(logicDocument) && ABOUT_COMMENTS.indexOf(action.Description) < 0)
			{
				action.othersPart = refusalOfChange(logicDocument, change, action.madeHere);
				if (action.othersPart)
					counts.last = change.constructor && change.constructor.name || "";
			}
		}
		return addChange.apply(this, arguments);
	};

	let startAction = CDocument.prototype.StartAction;
	CDocument.prototype.StartAction = function()
	{
		if (!this.IsActionStarted())
		{
			this.Action.othersPart = null;
			this.Action.madeHere   = {};
		}
		return startAction.apply(this, arguments);
	};
	let checkActionLock = CDocument.prototype.private_CheckActionLock;
	CDocument.prototype.private_CheckActionLock = function()
	{
		let refusal = this.Action.othersPart;
		if (refusal && this.Action.PointsCount && !this.Action.CancelAction)
		{
			this.Action.CancelAction = true;
			counts.takenBack++;
			tell(this, refusal);
		}
		this.Action.othersPart = null;
		return checkActionLock.apply(this, arguments);
	};

	// Undo and Redo only go through the person's own actions, but a part may have changed hands since.
	function wouldChangeOthers(logicDocument, changes, isUndo)
	{
		return changes.reduce(function(refusal, change)
		{
			return refusal || (change ? refusalOfChange(logicDocument, change, {}, isUndo) : null);
		}, null);
	}
	function changesToUndo(logicDocument)
	{
		let history = logicDocument.History, shared = AscCommon.CollaborativeEditing.CoHistory;
		if (history.Can_Undo())
			return history.Points[history.Index].Items.map(function(item) { return item.Data; });
		let range = shared && shared.OwnRanges.length ? shared.OwnRanges[shared.OwnRanges.length - 1] : null;
		return range ? shared.Changes.slice(range.Position, range.Position + range.Length) : [];
	}
	function onlyOwn(step, changesOf, isUndo)
	{
		return function()
		{
			let refusal = settingsOf(this) ? wouldChangeOthers(this, changesOf(this), isUndo) : null;
			if (!refusal)
				return step.apply(this, arguments);
			counts.undone++;
			tell(this, refusal);
		};
	}
	CDocument.prototype.Document_Undo = onlyOwn(CDocument.prototype.Document_Undo, changesToUndo, true);
	CDocument.prototype.Document_Redo = onlyOwn(CDocument.prototype.Document_Redo, function(logicDocument)
	{
		let history = logicDocument.History;
		return history.Can_Redo() ? history.Points[history.Index + 1].Items.map(function(item) { return item.Data; }) : [];
	}, false);

	// --------------------------------------------- 3. watching: what arrives from the others, in one's own parts
	// Another person's page should never send a change to a part of this person's. If one does (their page's
	// code was changed), this page says so to the app: {from, part}. Nothing is refused: both must stay the same.
	let arrivedFrom = null, arrivedMade = {}, touched = {};
	let applyOthers = AscCommon.CCollaborativeEditingBase.prototype.Apply_OtherChanges;
	AscCommon.CCollaborativeEditingBase.prototype.Apply_OtherChanges = function()
	{
		touched = {};
		applyOthers.apply(this, arguments);
		// A comment on the words splits them and joins them again: only a difference in words or look counts.
		for (let part in touched)
		{
			if (touched[part].before === wordsAndLook(this.m_oLogicDocument, part))
				continue;
			counts.arrived++;
			counts.arrivedLast = part;
			this.m_oLogicDocument.Api.sendEvent("asc_onReportEditorOthersChange", touched[part].from, part);
			if (window.g_asc_plugins)
				window.g_asc_plugins.onPluginEvent("onReportEditorOthersChange", {"from" : touched[part].from, "part" : part});
		}
		touched = {};
	};
	let applyData   = AscCommon.CCollaborativeChanges.prototype.Apply_Data;
	AscCommon.CCollaborativeChanges.prototype.Apply_Data = function()
	{
		arrivedFrom = this.arrivedFrom || null;
		try
		{
			return applyData.apply(this, arguments);
		}
		finally
		{
			arrivedFrom = null;
		}
	};
	let addOverall = AscCommon.CCollaborativeEditingBase.prototype.private_AddOverallChange;
	AscCommon.CCollaborativeEditingBase.prototype.private_AddOverallChange = function(change)
	{
		let logicDocument = this.m_oLogicDocument;
		if (arrivedFrom && change && change.GetClass && settingsOf(logicDocument))
		{
			if (change instanceof AscCommon.CChangesTableIdAdd)
				arrivedMade[change.Id] = true;
			else
			{
				let part = ownPartOf(logicDocument, change, arrivedMade);
				if (null !== part && undefined === touched[part])
					touched[part] = {from : arrivedFrom, before : wordsAndLook(logicDocument, part)};
			}
		}
		return addOverall.apply(this, arguments);
	};
	// This person's part a change is in, or null.
	function ownPartOf(logicDocument, change, made)
	{
		let object = change.GetClass(), place;
		if (!object || object === AscCommon.g_oTableId || object instanceof AscCommon.CComments || object instanceof AscCommon.CComment)
			return null;
		if (object === logicDocument)
			place = change instanceof CChangesDocumentAddItem ? change.Pos - 1 : change instanceof CChangesDocumentRemoveItem ? change.Pos : null;
		else
			place = object.Get_Id && true === made[object.Get_Id()] ? null : placeOf(logicDocument, object);
		let part = "number" === typeof place && place >= 0 ? partAt(logicDocument, place) : null;
		return part && true === settingsOf(logicDocument).own[part.key] ? part.key : null;
	}
	// A part's words and look as one string, however they are split into runs, comments left out.
	function wordsAndLook(logicDocument, key)
	{
		let found = [], writer = new AscCommon.CMemory();
		function lookOf(properties)
		{
			writer.Seek(0);
			properties.Write_ToBinary(writer);
			return writer.GetBase64Memory();
		}
		logicDocument.Content.forEach(function(element, index)
		{
			let part = partAt(logicDocument, index);
			if (!part || part.key !== key)
				return;
			if (element instanceof CTable)
				found.push("table " + element.TableGrid.join() + " " + element.Content.map(function(row) { return row.Content.length; }).join());
			let paragraphs = element instanceof Paragraph ? [element] : element.GetAllParagraphs({All : true});
			paragraphs.forEach(function(paragraph)
			{
				let last = null;
				found.push("\n" + lookOf(paragraph.Pr));
				paragraph.CheckRunContent(function(run)
				{
					if (!run.Content.length)
						return;
					let look = lookOf(run.Pr) + run.GetReviewType();
					if (look !== last)
						found.push("|" + look + "|");
					last = look;
					run.Content.forEach(function(item)
					{
						found.push(item.Type + ":" + (undefined !== item.Value ? item.Value : item.Extent ? item.Extent.W + "x" + item.Extent.H : ""));
					});
				});
			});
		});
		return found.join(" ");
	}
	// Who sent each change, as the document server says it (never the page that sent it).
	function noteSenders(editor)
	{
		let coAuthoring = editor && editor.CoAuthoringApi, onSaveChanges = coAuthoring && coAuthoring.onSaveChanges;
		if (!onSaveChanges || editor.notesSenders)
			return;
		let setChange = editor._coAuthoringSetChange, from = null;
		editor.notesSenders = true;
		coAuthoring.onSaveChanges = function(changes, userId, isFirstLoad)
		{
			from = isFirstLoad ? null : userId;
			try
			{
				return onSaveChanges.apply(this, arguments);
			}
			finally
			{
				from = null;
			}
		};
		editor._coAuthoringSetChange = function()
		{
			let waiting = AscCommon.CollaborativeEditing.m_aChanges, before = waiting.length;
			setChange.apply(editor, arguments);
			for (let i = before; from && i < waiting.length; ++i)
				waiting[i].arrivedFrom = from;
		};
	}
	let initEnd = api._coAuthoringInitEnd;
	api._coAuthoringInitEnd = function()
	{
		initEnd.apply(this, arguments);
		noteSenders(this);
	};
	noteSenders(window["Asc"]["editor"] || window["editor"]); // the first editor is there before this file

	// ------------------------------------------------------- on this screen only: which parts are one's own
	// A line in the margin beside each of this person's parts. It is drawn, never written: nothing of it is in
	// the file, in print, or on anyone else's screen.
	const LINE = {colour : [47, 128, 237], width : 0.9, gap : 5}; // millimetres
	let drawPage = CDocument.prototype.Draw;
	CDocument.prototype.Draw = function(pageIndex, graphics)
	{
		drawPage.apply(this, arguments);
		if (settingsOf(this) && graphics.isSupportEditFeatures() && !graphics.isPdf() && !graphics.IsThumbnail)
			linesOn(this, pageIndex).forEach(function(line)
			{
				graphics.b_color1(LINE.colour[0], LINE.colour[1], LINE.colour[2], 255);
				graphics.rect(line.x, line.top, LINE.width, line.bottom - line.top);
				graphics.df();
			});
	};
	function linesOn(logicDocument, pageIndex)
	{
		let page = logicDocument.Pages[pageIndex], lines = [], last = null;
		(page ? page.Sections : []).forEach(function(section)
		{
			section.Columns.forEach(function(column, columnIndex)
			{
				last = null;
				for (let index = column.Pos; !column.IsEmpty() && index <= column.EndPos; ++index)
				{
					let element = logicDocument.Content[index], part = partAt(logicDocument, index);
					if (!element || !part || part.isStart || !settingsOf(logicDocument).own[part.key])
					{
						last = null;
						continue;
					}
					let onPage = logicDocument.private_GetElementPageIndex(index, pageIndex, columnIndex, section.Columns.length, section.GetIndex());
					let bounds = element.GetPageBounds(onPage);
					if (!bounds || !(bounds.Bottom > bounds.Top))
						continue;
					if (last && last.key === part.key)
						last.bottom = Math.max(last.bottom, bounds.Bottom);
					else
						lines.push(last = {key : part.key, x : column.X - LINE.gap, top : bounds.Top, bottom : bounds.Bottom});
				}
			});
		});
		return lines;
	}

	counts.linesOn = linesOn;

	// ------------------------------------------------------------------------------- telling the person
	function tell(logicDocument, refusal)
	{
		if (logicDocument.Api)
			logicDocument.Api.sendEvent("asc_onReportEditorLockedPart", endOfSelection(logicDocument), refusal.note);
	}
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

	// ------------------------------------------------------------------------------ what a plugin says
	api["pluginMethod_SetOwnParts"] = function(value)
	{
		told = read(value);
		let logicDocument = this.WordControl && this.WordControl.m_oLogicDocument;
		if (logicDocument)
		{
			logicDocument.UpdateInterface();
			logicDocument.ReDraw();
		}
		return true;
	};
})(window);
