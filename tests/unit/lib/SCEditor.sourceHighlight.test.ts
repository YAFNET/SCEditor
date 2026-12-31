import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/formats/bbcode.js';
import 'src/plugins/undo.js';
import 'src/plugins/mentions.js';

describe('lib/SCEditor - sourceHighlight option', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	let editor;

	const createEditor = (options = {}) => {
		editor?.destroy();

		const textarea = document.createElement('textarea');
		$fixture.replaceChildren();
		$fixture.append(textarea);

		editor = new SCEditor(textarea, {
			format: 'bbcode',
			plugins: '',
			startInSourceMode: true,
			sourceHighlight: true,
			width: 500,
			height: 300,
			...options
		});
	};

	const container = () => $fixture.querySelector('.sceditor-source');
	const lines = () => [...container().querySelectorAll('.pce-line')]
		.map((line) => line.textContent.replace(/\n$/, ''));
	const tokens = (type) => [...container().querySelectorAll(`.token.${type}`)]
		.map((token) => token.textContent);

	beforeEach(() => {
		SCEditor.commands = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		editor?.destroy();
		editor = null;
	});

	it('is off by default', () => {
		createEditor({ sourceHighlight: undefined });

		expect(container()).toBeNull();
		expect(editor.getSourceEditor().parentNode.classList.contains('sceditor-container')).toBe(true);
	});

	it('highlights the value line by line', () => {
		createEditor();
		editor.val('[b]bold[/b]\n[url=https://example.com?a=1&b=2]<link>[/url]');

		expect(lines()).toEqual([
			'[b]bold[/b]',
			'[url=https://example.com?a=1&b=2]<link>[/url]'
		]);
		expect(tokens('tag')).toEqual(['b', 'b', 'url', 'url']);
		expect(tokens('attr-value')).toEqual(['https://example.com?a=1&b=2']);
	});

	it('highlights attributes, values with spaces and list items', () => {
		createEditor();
		editor.val('[quote=John O\'Neil;12][img width=10 height="20"]a[/img][*]b[/quote]');

		expect(tokens('tag')).toEqual(['quote', 'img', 'img', '*', 'quote']);
		expect(tokens('attr-name')).toEqual(['width', 'height']);
		expect(tokens('attr-value')).toEqual(['John O\'Neil;12', '10', '"20"']);
	});

	it('does not highlight the content of a code block and text in brackets', () => {
		createEditor();
		editor.val('[code=csharp;2-3,7]a[b]\n[i]x[/i][/code] [1] [ b ]');

		expect(tokens('tag')).toEqual(['code', 'code']);
	});

	it('only shows line numbers for another format', () => {
		createEditor({ format: '' });
		editor.val('[b]bold[/b]');

		expect(lines()).toEqual(['[b]bold[/b]']);
		expect(tokens('tag')).toEqual([]);
	});

	it('updates when text is typed, inserted and a tag is closed', () => {
		createEditor();
		const source = editor.getSourceEditor();

		source.value = '[i]';
		source.dispatchEvent(new InputEvent('input', { bubbles: true }));
		expect(tokens('tag')).toEqual(['i']);

		editor.val('text');
		source.setSelectionRange(0, 4);
		editor.insertText('[b]', '[/b]');
		expect(lines()).toEqual(['[b]text[/b]']);
		expect(source.selectionStart).toBe(7);

		editor.val('[b');
		source.setSelectionRange(2, 2);
		source.dispatchEvent(new KeyboardEvent('keydown', { key: ']' }));
		expect(lines()).toEqual(['[b[/b]']);
	});

	it('shows and hides the whole source editor when the mode is changed', () => {
		createEditor({ startInSourceMode: false });
		expect(container().style.display).toBe('none');

		editor.val('[b]bold[/b]');
		editor.sourceMode(true);
		expect(container().style.display).toBe('');
		expect(tokens('tag')).toEqual(['b', 'b']);

		editor.sourceMode(false);
		expect(container().style.display).toBe('none');
	});

	it('supports the options of the editor', () => {
		createEditor({ rtl: true, readOnly: true, spellcheck: true });

		expect(container().classList.contains('pce-rtl')).toBe(true);
		expect(editor.rtl()).toBe(true);
		expect(editor.getSourceEditor().readOnly).toBe(true);
		expect(editor.getSourceEditor().spellcheck).toBe(true);

		editor.rtl(false);
		expect(container().classList.contains('pce-rtl')).toBe(false);

		createEditor({ spellcheck: false });
		// set on the container of the editor, the textarea must not override it
		expect(container().closest('[spellcheck=false]')).not.toBeNull();
		expect(editor.getSourceEditor().hasAttribute('spellcheck')).toBe(false);
	});

	it('works with the undo plugin', () => {
		createEditor({ plugins: 'undo' });
		const source = editor.getSourceEditor();
		const undo = (inputType) => source.dispatchEvent(
			new InputEvent('beforeinput', { inputType, cancelable: true })
		);

		editor.val('[b]one[/b]');
		editor.val('[i]two[/i]');

		undo('historyUndo');
		expect(source.value).toBe('[b]one[/b]');
		expect(tokens('tag')).toEqual(['b', 'b']);

		undo('historyRedo');
		expect(source.value).toBe('[i]two[/i]');
		expect(tokens('tag')).toEqual(['i', 'i']);
	});

	it.each([true, false])('shows the list of the mentions plugin (highlight: %s)', async (sourceHighlight) => {
		vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
			json: () => Promise.resolve([{ id: 1, name: 'Alice', avatar: '' }])
		})));

		createEditor({ plugins: 'mentions', sourceHighlight });

		const source = editor.getSourceEditor();
		const text = 'Some text before @Ali';

		editor.val(text);
		editor.focus();
		source.setSelectionRange(text.length, text.length);

		const list = $fixture.querySelector('.user.fixed-top');
		expect(list.parentNode.classList.contains('sceditor-container')).toBe(true);

		source.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyI' }));
		await new Promise((resolve) => setTimeout(resolve, 20));

		const longer = text + 'c';
		editor.val(longer);
		source.setSelectionRange(longer.length, longer.length);
		source.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC' }));

		expect(list.textContent).toContain('Alice');
	});
});
