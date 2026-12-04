import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/formats/bbcode.js';

describe('lib/SCEditor - the name of a quote', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	let editor;

	const createEditor = (value) => {
		const textarea = document.createElement('textarea');
		textarea.value = value;
		$fixture.replaceChildren();
		$fixture.append(textarea);

		editor = new SCEditor(textarea, { format: 'bbcode' });

		// the name of a forum quote is a block of its own (YAF shows it as a flex box with an icon), with it
		// the browser put the text typed over a selection into the name
		const doc = editor.getBody().ownerDocument;
		const style = doc.createElement('style');
		style.textContent = '.bbcode-quote-header{display:flex;gap:.5rem}' +
			'.bbcode-quote-header::before{content:"Q"}';
		doc.head.append(style);

		return editor;
	};

	const body = () => editor.getBody();

	/** Selects from the start of the first node to the end of the second node. */
	const select = (start, startOffset, end, endOffset) => {
		const doc = body().ownerDocument;

		editor.focus();

		const range = doc.createRange();
		range.setStart(start, startOffset);
		range.setEnd(end, endOffset);

		const selection = doc.getSelection();
		selection.removeAllRanges();
		selection.addRange(range);
	};

	/** Selects everything, like Ctrl+A. */
	const selectAll = () => {
		editor.focus();
		select(body(), 0, body(), body().childNodes.length);
	};

	const cite = () => body().querySelector('cite');

	beforeEach(() => {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;
	});

	afterEach(() => {
		if (editor) {
			editor.destroy();
			editor = null;
		}
	});

	it('the text typed over everything is the text, not the name of the quote', async () => {
		createEditor('[quote=admin;12]hi[/quote]');

		selectAll();

		await userEvent.keyboard('new text');

		expect(cite()).toBeNull();
		expect(editor.val().trim()).toBe('new text');
	});

	it('the text typed over everything with text before and after the quote', async () => {
		createEditor('[quote=admin;12]hi[/quote]\nafter');

		selectAll();

		await userEvent.keyboard('new text');

		expect(editor.val().trim()).toBe('new text');
	});

	it('Backspace on everything empties the editor', async () => {
		createEditor('[quote=admin;12]hi[/quote]');

		selectAll();

		await userEvent.keyboard('{Backspace}');

		expect(editor.val().trim()).toBe('');
	});

	it('Enter on everything removes the quote', async () => {
		createEditor('[quote=admin;12]hi[/quote]');

		selectAll();

		await userEvent.keyboard('{Enter}');

		expect(editor.val()).not.toContain('quote');
		expect(editor.val()).not.toContain('hi');
	});

	it('a selection from the name into the text of the quote keeps the name', async () => {
		createEditor('[quote=admin;12]hello world[/quote]');

		const text = Array.from(body().querySelector('blockquote').childNodes)
			.find(node => node.nodeType === Node.TEXT_NODE && node.textContent.includes('hello'));

		select(cite().firstChild, 2, text, 'hello'.length);

		await userEvent.keyboard('bye');

		expect(cite().textContent).toBe('admin');
		expect(editor.val().trim()).toBe('[quote=admin;12]bye world[/quote]');
	});

	it('the name can still be changed', async () => {
		createEditor('[quote=admin;12]hi[/quote]');

		select(cite().firstChild, 0, cite().firstChild, 'admin'.length);

		await userEvent.keyboard('Alice');

		expect(editor.val().trim()).toBe('[quote=Alice;12]hi[/quote]');
	});

	it('the text pasted over everything is the text, not the name of the quote', () => {
		createEditor('[quote=admin;12]hi[/quote]');

		selectAll();

		const clipboardData = new DataTransfer();
		clipboardData.setData('text/plain', 'pasted text');

		body().dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));

		expect(cite()).toBeNull();
		expect(editor.val().trim()).toBe('pasted text');
	});
});
