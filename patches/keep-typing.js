/*
 * Modification of ONLYOFFICE Docs 10.0.0 (sdkjs), 22 and 23 December 2026, for a clinic's report editor.
 * Based on ONLYOFFICE, copyright (C) Ascensio System SIA. This file is ours, and is published under
 * the same licence as the program it extends.
 *
 * What it fixes: with two or more people in a document, some actions (Enter, bold and other
 * formatting) first ask the server for a lock, and the editor locks itself until the answer comes.
 * Whatever was typed in that time was thrown away: on a home connection, often the first letters of
 * a new line. Now it is kept, and typed in the same order as soon as the editor is free again. If the
 * server says no (someone else took the same lock a moment earlier), ONLYOFFICE takes back the action
 * that asked, as before; a key is then pressed again a moment later (up to four times, over about
 * four seconds), and what was typed after it follows it. Such a no comes mostly from ONLYOFFICE's own
 * list of locks, while it is still letting go of an earlier one.
 *
 * The same when two people write in one paragraph: for a moment after one of them presses Enter there, or
 * makes words bold, ONLYOFFICE holds the paragraph for that person and threw away what the other typed in
 * it. That is kept too, for up to four seconds, and typed as soon as the paragraph is free (23 December 2026).
 *
 * And a request for a lock that never got its answer. Each time ONLYOFFICE takes in someone else's change it
 * tells the server to let go of all this window's locks, even when it has none. A request sent right behind
 * that message was let go of with them, without an answer, so the editor stayed locked for ten seconds and
 * what was typed was dropped. Now nothing is sent when there is nothing to let go of, and a request waits a
 * moment when there is (23 December 2026).
 *
 * Kept: text from the keyboard, the keys the document acts on itself (Enter, Backspace, Delete, Tab,
 * the arrows, Home, End, Page Up and Page Down) and shortcuts that change the text, such as bold or
 * undo. Cut, copy, paste, save and the like go on as before. Typing held for more than 10 seconds
 * (a lost connection) is dropped, as it always was.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function(window)
{
	"use strict";

	const KEYS_THE_DOCUMENT_ACTS_ON = [8, 9, 13, 33, 34, 35, 36, 37, 38, 39, 40, 46];
	const SHORTCUTS_LEFT_AS_THEY_ARE = [
		"OpenFilePanel", "OpenFindDialog", "OpenFindAndReplaceMenu", "OpenCommentsPanel", "OpenCommentField",
		"OpenChatPanel", "Save", "PrintPreviewAndPrint", "SaveAs", "OpenHelpMenu", "OpenExistingFile",
		"NextFileTab", "PreviousFileTab", "CloseFile", "OpenContextMenu", "CloseMenu", "Zoom100", "ScrollDown",
		"ScrollUp", "ZoomIn", "ZoomOut", "Cut", "Copy", "Paste", "PasteTextWithoutFormat",
		"SpecialOptionsKeepSourceFormat", "SpecialOptionsKeepTextOnly", "SpecialOptionsOverwriteCells",
		"SpecialOptionsNestTable", "InsertHyperlink", "VisitHyperlink"
	];
	const NOT_PRESSED_AGAIN = ["EditUndo", "EditRedo"];
	const KEYS_THAT_CHANGE_TEXT = [8, 9, 13, 46];
	const GIVE_UP_AFTER     = 10000; // ms
	const WAIT_FOR_OTHERS   = 4000;  // ms
	const TRY_AGAIN_AFTER   = [250, 500, 1000, 2000]; // ms, then it is left undone as ONLYOFFICE leaves it
	const ASK_AFTER_LETTING_GO = 150; // ms

	let held     = []; // [{at, notBefore, type}] in the order they were typed
	let asking   = []; // when each lock request still waiting for its answer was sent
	let pressing = null; // the key ONLYOFFICE is acting on now, if it may be pressed again: {logicDocument, key, tries}
	let timer    = null;
	let types    = null;
	let hasLocks = false; // does the server hold any lock for this window?
	let letGoAt  = 0;     // when this window last told the server to let go of its locks

	// Counts only, for tests: never what was typed.
	let counts = AscWord.keptTyping = {held : 0, typed : 0, dropped : 0, refused : 0, again : 0, waited : 0, askedLater : 0,
		nothingToLetGo : 0};

	function editorLocked()
	{
		let coEditing = AscCommon.CollaborativeEditing;
		return !!(coEditing && coEditing.Get_GlobalLock());
	}
	function waitingForLock()
	{
		let now = Date.now();
		asking  = asking.filter(function(at) { return now - at < GIVE_UP_AFTER; });
		return asking.length > 0 && editorLocked();
	}
	function holding()
	{
		return held.length > 0 || waitingForLock();
	}
	// Is the paragraph the cursor is in held for someone else just now? Not asked where this person may not write
	// at all (own-parts.js): there is nothing to wait for there.
	function takenForNow()
	{
		let control       = window["editor"] && window["editor"].WordControl;
		let logicDocument = control && control.m_oLogicDocument;
		if (!logicDocument || (AscWord.mayWriteHere && !AscWord.mayWriteHere(logicDocument)))
			return false;
		let object = logicDocument.GetCurrentParagraph();
		for (let step = 0; object && step < 30; ++step)
		{
			if (object.Lock && object.Lock.Is_Locked())
				return true;
			object = object.Parent || object.parent;
		}
		return false;
	}
	function hold(type)
	{
		held.push({at : Date.now(), notBefore : 0, type : type});
		counts.held++;
		later(20);
	}
	function later(ms)
	{
		if (null === timer)
			timer = setTimeout(typeHeld, Math.max(0, ms));
	}
	function typeHeld()
	{
		if (null !== timer)
			clearTimeout(timer);
		timer = null;

		// Each step can ask for a lock again (Enter does): the rest then waits for that answer.
		while (held.length && !editorLocked())
		{
			let wait = held[0].notBefore - Date.now();
			if (wait > 0)
				return later(wait);
			if (Date.now() - held[0].at < WAIT_FOR_OTHERS && takenForNow())
			{
				counts.waited++;
				return later(50);
			}

			let item = held.shift();
			try
			{
				item.type();
				counts.typed++;
			}
			catch (error)
			{
				counts.dropped++;
				console.error("Report editor: a kept key could not be typed", error && error.name);
			}
		}

		if (!held.length)
			return;

		if (Date.now() - held[0].at > GIVE_UP_AFTER)
		{
			counts.dropped += held.length;
			held = [];
			return;
		}
		later(20);
	}

	// ------------------------------------------------------------- lock requests and their answers
	let saveChanges = AscCommon.CDocsCoApi.prototype.saveChanges;
	AscCommon.CDocsCoApi.prototype.saveChanges = function(changes, deleteIndex, additionalInfo, canUnlockDocument, canReleaseLocks)
	{
		if (canReleaseLocks)
			hasLocks = false;
		return saveChanges.apply(this, arguments);
	};
	let unLockDocument = AscCommon.CDocsCoApi.prototype.unLockDocument;
	AscCommon.CDocsCoApi.prototype.unLockDocument = function(isSave, canUnlockDocument, deleteIndex, canReleaseLocks)
	{
		if (!hasLocks && !isSave && !canUnlockDocument && (null === deleteIndex || undefined === deleteIndex))
		{
			counts.nothingToLetGo++;
			return;
		}
		if (canReleaseLocks)
			hasLocks = false;
		letGoAt = Date.now();
		return unLockDocument.apply(this, arguments);
	};

	let askLock = AscCommon.CDocsCoApi.prototype.askLock;
	AscCommon.CDocsCoApi.prototype.askLock = function(ids, callback)
	{
		let me = this, sent = Date.now(), from = pressing;
		asking.push(sent);
		function answered(result)
		{
			let refused   = !!(result && result["error"]);
			if (!refused || "Timed out" === result["error"])
				hasLocks = true;
			let takenBack = refused && editorLocked(); // ONLYOFFICE takes the action back only while it is locked
			if (refused)
				counts.refused++;
			try
			{
				return callback ? callback.apply(this, arguments) : undefined;
			}
			finally
			{
				let index = asking.indexOf(sent);
				if (index >= 0)
					asking.splice(index, 1);

				if (takenBack && from && from.tries < TRY_AGAIN_AFTER.length)
				{
					counts.again++;
					let now = Date.now();
					held.unshift({at : now, notBefore : now + TRY_AGAIN_AFTER[from.tries], type : function()
					{
						press(from.logicDocument, from.key, from.tries + 1);
					}});
				}
				// Right after ONLYOFFICE has finished with the answer, before the next key arrives.
				if (held.length)
					Promise.resolve().then(typeHeld);
			}
		}

		let wait = letGoAt + ASK_AFTER_LETTING_GO - sent;
		if (wait <= 0)
			return askLock.call(this, ids, answered);
		counts.askedLater++;
		setTimeout(function() { askLock.call(me, ids, answered); }, wait);
	};

	// --------------------------------------------------------------------------------------- text
	let api              = window["asc_docs_api"].prototype;
	let enterText        = api.asc_enterText;
	let correctEnterText = api.asc_correctEnterText;

	function copyOf(value)
	{
		return Array.isArray(value) ? value.slice() : value;
	}

	api.asc_enterText = function(value)
	{
		if (!holding() && !takenForNow())
			return enterText.call(this, value);

		let me = this, text = copyOf(value);
		hold(function() { enterText.call(me, text); });
		return true;
	};
	api.asc_correctEnterText = function(oldValue, newValue)
	{
		if (!holding() && !takenForNow())
			return correctEnterText.call(this, oldValue, newValue);

		// As ONLYOFFICE's input box does: if the correction can't be made, the new text is typed.
		let me = this, before = copyOf(oldValue), after = copyOf(newValue);
		hold(function()
		{
			if (true !== correctEnterText.call(me, before, after))
				enterText.call(me, after);
		});
		return true;
	};

	// --------------------------------------------------------------------------------------- keys
	function shortcutTypes(names)
	{
		return names.map(function(name) { return Asc.c_oAscDocumentShortcutType[name]; });
	}
	// What kind of key it is: null for keys left as they are, else {again, changes} (may it be pressed again, and
	// does it change the text).
	function kindOf(logicDocument, e)
	{
		if (45 === e.KeyCode || (46 === e.KeyCode && e.ShiftKey)) // Insert, Shift+Delete: copy, cut, paste
			return null;

		if (null === types)
			types = {leftAlone : shortcutTypes(SHORTCUTS_LEFT_AS_THEY_ARE), notAgain : shortcutTypes(NOT_PRESSED_AGAIN)};

		let type = logicDocument.Api.getShortcut(e);
		if (type)
		{
			let again = types.notAgain.indexOf(type) < 0;
			return types.leftAlone.indexOf(type) < 0 ? {again : again, changes : again} : null;
		}

		return KEYS_THE_DOCUMENT_ACTS_ON.indexOf(e.KeyCode) < 0 ? null
			: {again : true, changes : KEYS_THAT_CHANGE_TEXT.indexOf(e.KeyCode) >= 0};
	}
	function keyOf(e)
	{
		return {
			AltKey : e.AltKey, CtrlKey : e.CtrlKey, ShiftKey : e.ShiftKey, MacCmdKey : e.MacCmdKey,
			AltGr : e.AltGr, Sender : e.Sender, CharCode : e.CharCode, KeyCode : e.KeyCode, Which : e.Which
		};
	}
	// Presses a kept key now. ONLYOFFICE's own code also reads the shared keyboard object, so it carries the key.
	function press(logicDocument, key, tries)
	{
		let shared  = AscCommon.global_keyboardEvent;
		let now     = keyOf(shared);
		let control = logicDocument.Api.WordControl;
		let was     = pressing;
		Object.assign(shared, key);
		let kind = kindOf(logicDocument, shared);
		pressing = kind && kind.again ? {logicDocument : logicDocument, key : key, tries : tries} : null;
		try
		{
			if (control)
				control.StartUpdateOverlay();
			onKeyDown.call(logicDocument, shared);
		}
		finally
		{
			if (control)
				control.EndUpdateOverlay();
			pressing = was;
			Object.assign(shared, now);
		}
	}

	let onKeyDown = CDocument.prototype.OnKeyDown;
	CDocument.prototype.OnKeyDown = function(e)
	{
		let kind = kindOf(this, e);
		if (kind && (holding() || (kind.changes && takenForNow())))
		{
			let logicDocument = this, key = keyOf(e);
			hold(function() { press(logicDocument, key, 0); });
			return keydownresult_PreventAll;
		}

		let was  = pressing;
		pressing = kind && kind.again ? {logicDocument : this, key : keyOf(e), tries : 0} : null;
		try
		{
			return onKeyDown.call(this, e);
		}
		finally
		{
			pressing = was;
		}
	};
})(window);
