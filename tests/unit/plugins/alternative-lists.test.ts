import { describe, it, expect, vi } from 'vitest';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/sceditor.js';

describe('plugins/alternative-lists', () => {
	const init = (format) => new sceditor.plugins['alternative-lists']().init.call({ opts: { format } });

	const createEditor = () => {
		const editor = { opts: defaultOptions, __UNSTABLE__sanitize: x => x };
		(new sceditor.formats.bbcode()).init.call(editor);

		return editor;
	};

	// first: the plugin changes the global BBCodes
	it('does nothing for another format', () => {
		const before = sceditor.command.get('bulletlist').txtExec;
		init('xhtml');

		expect(sceditor.command.get('bulletlist').txtExec).toBe(before);
	});

	it.each([
		['list', 'ul'],
		['list=1', 'ol']
	])('converts [%s] to a list and back', (tag, element) => {
		init('bbcode');

		const editor = createEditor();
		const container = document.createElement('div');
		container.innerHTML = editor.fromBBCode(`[${tag}][*]one[*]two[/list]`);

		const items = [...container.querySelectorAll(`${element} > li`)].map(li => li.textContent.trim());

		expect(items).toEqual(['one', 'two']);
		expect(editor.toBBCode(container.innerHTML).replace(/\s/g, '')).toBe(`[${tag}][*]one[*]two[/list]`);
	});

	it.each([
		['bulletlist', '[list]'],
		['orderedlist', '[list=1]']
	])('%s makes an item of each selected line', (command, tag) => {
		init('bbcode');

		const insertText = vi.fn();
		sceditor.command.get(command).txtExec.call({ insertText }, null, 'one\r\ntwo');

		expect(insertText).toHaveBeenCalledWith(`${tag}\n[*]one\n[*]two\n[/list]`);
	});
});
