import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/formats/bbcode.js';

describe('formats/bbcode - commands in the source mode', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	let editor;

	const open = (command) => {
		$fixture.querySelector(`.sceditor-button-${command}`).click();

		return $fixture.querySelector('.sceditor-dropdown');
	};

	const submit = (command, fields) => {
		const dialog = open(command);

		Object.keys(fields).forEach(id => {
			dialog.querySelector(`#${id}`).value = fields[id];
		});
		dialog.querySelector('.button').click();
	};

	const select = (text) => {
		editor.val(text);
		editor.getSourceEditor().setSelectionRange(0, text.length);
	};

	beforeEach(() => {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;

		const textarea = document.createElement('textarea');
		$fixture.replaceChildren(textarea);

		editor = new SCEditor(textarea, {
			format: 'bbcode',
			toolbar: Object.keys(defaultCommands).join(',')
		});
		editor.sourceMode(true);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		editor.destroy();
	});

	it.each([
		['bold', '[b]text[/b]'],
		['mark', '[h]text[/h]'],
		['table', '[table][tr][td]text[/td][/tr][/table]']
	])('%s wraps the selected text', (command, expected) => {
		select('text');
		open(command);

		expect(editor.val()).toBe(expected);
	});

	it('bulletlist makes an item of each selected line', () => {
		select('one\ntwo');
		open('bulletlist');

		expect(editor.val()).toBe('[list]\n[li]one[/li]\n[li]two[/li]\n[/list]');
	});

	it.each([
		['the typed text', 'note', '[note=warning]note[/note]'],
		['the selected text when nothing is typed', '', '[note=warning]text[/note]']
	])('note inserts %s', (_, txt, expected) => {
		select('text');
		submit('note', { type: 'warning', txt });

		expect(editor.val()).toBe(expected);
	});

	it('albums opens the album images', () => {
		const load = vi.fn();
		vi.stubGlobal('getAlbumImagesData', load);

		expect(open('albums').querySelector('#PostAlbumsListPlaceholder')).not.toBeNull();
		expect(load).toHaveBeenCalledWith(6, 0, false);
	});

	it('attachments opens the upload dialog', () => {
		const show = vi.fn();
		vi.stubGlobal('bootstrap', {
			Modal: function () {
				this.show = show;
				this._element = document.createElement('div');
			}
		});
		open('attachments');

		expect(show).toHaveBeenCalledOnce();
	});

	it('orderedlist makes an item of each selected line', () => {
		select('one\ntwo');
		open('orderedlist');

		expect(editor.val()).toBe('[list=I]\n[li]one[/li]\n[li]two[/li]\n[/list]');
	});

	it.each([
		['font', 'font', 'font'],
		['size', 'size', 'size'],
		['color', 'color', 'color'],
		['code', 'language', 'code']
	])('%s wraps the selected text with the selected option', (command, data, tag) => {
		select('text');

		const option = open(command).querySelector(`[data-${data}]`);
		const value = option.dataset[data];
		option.click();

		expect(editor.val()).toBe(`[${tag}=${value}]text[/${tag}]`);
	});

	it('extensions wraps the selected text', async () => {
		vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
			json: () => Promise.resolve([{ name: 'spoiler' }])
		})));
		select('text');

		const content = open('extensions');
		await vi.waitFor(() => expect(content.querySelector('[data-language]')).not.toBeNull());
		content.querySelector('[data-language]').click();

		expect(editor.val()).toBe('[spoiler]text[/spoiler]');
	});

	it.each([
		['image', { link: 'https://a.b/c.png' }, '[img]https://a.b/c.png[/img]'],
		['image', { link: 'https://a.b/c.png', des: 'desc' }, '[img=https://a.b/c.png]desc[/img]'],
		['email', { email: 'a@b.c' }, '[email=a@b.c]a@b.c[/email]'],
		['email', { email: 'a@b.c', des: 'Alice' }, '[email=a@b.c]Alice[/email]'],
		['link', { link: 'https://a.b/' }, '[url]https://a.b/[/url]'],
		['link', { link: 'https://a.b/', des: 'desc' }, '[url=https://a.b/]desc[/url]'],
		['media', { link: 'https://a.b/' }, '[media]https://a.b/[/media]'],
		['vimeo', { link: 'https://vimeo.com/123' }, '[vimeo]https://vimeo.com/123[/vimeo]'],
		['instagram', { link: 'https://www.instagram.com/p/Ab/' },
			'[instagram]https://www.instagram.com/p/Ab/[/instagram]'],
		['facebook', { link: 'https://www.facebook.com/1' }, '[facebook]https://www.facebook.com/1[/facebook]'],
		['youtube', { link: 'https://youtu.be/dQw4w9WgXcQ' }, '[youtube]https://youtu.be/dQw4w9WgXcQ[/youtube]']
	])('%s inserts the BBCode for %o', (command, fields, expected) => {
		submit(command, fields);

		expect(editor.val()).toBe(expected);
	});

	it('link uses the selected text as description', () => {
		select('text');
		submit('link', { link: 'https://a.b/' });

		expect(editor.val()).toBe('[url=https://a.b/]text[/url]');
	});
});
