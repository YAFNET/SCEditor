import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/plugins/undo.js';

describe('plugins/undo', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	let editor;

	const createEditor = (options = {}) => {
		const textarea = document.createElement('textarea');
		$fixture.replaceChildren(textarea);
		editor = new SCEditor(textarea, { plugins: 'undo', ...options });
	};

	const body = () => editor.getBody();

	/** Changes the text like the browser does and sends the input event. */
	const input = (text, inputType, data) => {
		body().innerHTML = `<p>${text}</p>`;
		const node = body().querySelector('p').firstChild;
		body().ownerDocument.getSelection().collapse(node, node.length);
		body().dispatchEvent(new InputEvent('input', { inputType, data, bubbles: true }));
	};

	const beforeInput = (element, inputType) => {
		const event = new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true });
		element.dispatchEvent(event);

		return event;
	};

	const undo = () => beforeInput(body(), 'historyUndo');
	const redo = () => beforeInput(body(), 'historyRedo');
	const text = () => body().textContent.trim();

	beforeEach(() => {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;
	});

	afterEach(() => editor.destroy());

	it('undoes and redoes values that were set', () => {
		createEditor();
		editor.val('<p>one</p>');
		editor.val('<p>two</p>');

		expect(undo().defaultPrevented).toBe(true);
		expect(text()).toBe('one');

		expect(redo().defaultPrevented).toBe(true);
		expect(text()).toBe('two');

		// nothing more to redo
		redo();
		expect(text()).toBe('two');
	});

	it('undoes typed text as one step until a space', () => {
		createEditor();
		editor.val('<p>x</p>');
		input('xa', 'insertText', 'a');
		input('xab', 'insertText', 'b');
		input('xab ', 'insertText', ' ');
		input('xab c', 'insertText', 'c');

		undo();
		expect(text()).toBe('xab');
		undo();
		expect(text()).toBe('x');
	});

	it('undoes deleted text as one step', () => {
		createEditor();
		editor.val('<p>abc</p>');
		input('ab', 'deleteContentBackward');
		input('a', 'deleteContentBackward');

		undo();
		expect(text()).toBe('abc');
	});

	it('undoes any other input as its own step', () => {
		createEditor();
		editor.val('<p>a</p>');
		input('ab', 'insertFromDrop');
		input('abc', 'insertFromDrop');

		undo();
		expect(text()).toBe('ab');
	});

	it('restores the cursor', () => {
		createEditor();
		// the first focus moves the cursor
		editor.focus();
		editor.val('<p>x</p>');
		input('hello', 'insertFromDrop');
		input('hello world', 'insertFromDrop');
		undo();

		const range = editor.getRangeHelper().selectedRange();

		expect(range.startContainer.nodeValue).toBe('hello');
		expect(range.startOffset).toBe(5);
	});

	it('a change after an undo removes the redo steps', () => {
		createEditor();
		editor.val('<p>one</p>');
		editor.val('<p>two</p>');
		undo();
		editor.val('<p>three</p>');

		redo();
		expect(text()).toBe('three');
		undo();
		expect(text()).toBe('one');
	});

	it('works in the source mode and across a change of the mode', () => {
		createEditor();
		editor.val('<p>one</p>');
		editor.sourceMode(true);
		editor.val('two');

		const source = editor.getSourceEditor();

		beforeInput(source, 'historyUndo');
		expect(editor.sourceMode()).toBe(true);
		expect(source.value).toContain('one');

		beforeInput(source, 'historyUndo');
		expect(editor.sourceMode()).toBe(false);
		expect(text()).toBe('one');
	});

	it('stores composed text when the composition ends', () => {
		createEditor();
		editor.val('<p>a</p>');
		body().innerHTML = '<p>ab</p>';
		body().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
		body().innerHTML = '<p>abc</p>';
		body().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));

		undo();
		expect(text()).toBe('ab');
	});

	it('removes typed text that is longer than maxLength', () => {
		createEditor({ maxLength: 15 });
		editor.val('<p>short</p>');
		input('short t', 'insertText', 't');
		input('short text that is too long', 'insertText', 'e');

		expect(text()).toBe('short');
	});

	it('a value that is longer than maxLength keeps the last change and cannot be redone', () => {
		createEditor({ maxLength: 20 });
		editor.val('<p>one</p>');
		editor.val('<p>two</p>');
		editor.val(`<p>${'long '.repeat(10)}</p>`);
		expect(text()).toBe('two');

		redo();
		expect(text()).toBe('two');
		undo();
		expect(text()).toBe('one');
	});

	it('a text that is already longer than maxLength can be shortened', () => {
		const textarea = document.createElement('textarea');
		textarea.value = `<p>${'x'.repeat(30)}</p>`;
		$fixture.replaceChildren(textarea);
		editor = new SCEditor(textarea, { plugins: 'undo', maxLength: 15 });

		input('x'.repeat(29), 'deleteContentBackward');
		expect(text()).toBe('x'.repeat(29));
		input('x'.repeat(28), 'deleteContentBackward');
		expect(text()).toBe('x'.repeat(28));
	});
});
