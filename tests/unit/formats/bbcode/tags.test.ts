import { describe, it, expect, beforeEach } from 'vitest';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/sceditor.js';

describe('formats/bbcode - tags', () => {
	let editor;

	const toElement = (html) => {
		const container = document.createElement('div');
		container.innerHTML = html;

		return container;
	};

	beforeEach(() => {
		editor = { opts: defaultOptions, __UNSTABLE__sanitize: x => x };
		(new sceditor.formats.bbcode()).init.call(editor);
	});

	it.each([
		['youtube', 'https://youtu.be/dQw4w9WgXcQ', 'https://youtube.com/embed/dQw4w9WgXcQ'],
		['vimeo', 'https://vimeo.com/12345', 'https://player.vimeo.com/video/12345'],
		['instagram', 'https://www.instagram.com/p/AbC/', 'https://www.instagram.com/p/AbC/embed/captioned/'],
		['facebook', 'https://www.facebook.com/1', 'https://www.facebook.com/plugins/post.php']
	])('[%s] is an embed in the editor and keeps its URL', (tag, url, src) => {
		const bbcode = `[${tag}]${url}[/${tag}]`;
		const html = editor.fromBBCode(bbcode);

		expect(toElement(html).querySelector('iframe').getAttribute('src')).toContain(src);
		expect(editor.toBBCode(html).trim()).toBe(bbcode);
	});

	it.each(['youtube', 'vimeo', 'instagram'])('[%s] with an unknown URL is a link', (tag) => {
		const container = toElement(editor.fromBBCode(`[${tag}]https://a.b/[/${tag}]`));

		expect(container.querySelector('iframe')).toBeNull();
		expect(container.querySelector('a').getAttribute('href')).toBe('https://a.b/');
	});

	it('[userlink] keeps the name of the user', () => {
		const html = editor.fromBBCode('[userlink]Alice[/userlink]');

		expect(toElement(html).querySelector('[data-user]').textContent).toBe('Alice');
		expect(editor.toBBCode(html).trim()).toBe('[userlink]Alice[/userlink]');
	});

	it.each([
		['10px', 1], ['13px', 2], ['16px', 3], ['18px', 4], ['24px', 5], ['32px', 6], ['48px', 7]
	])('a font size of %s is [size=%s]', (px, size) => {
		expect(editor.toBBCode(`<span style="font-size:${px}">text</span>`)).toBe(`[size=${size}]text[/size]`);
	});

	it('uses the font of the element or its style', () => {
		expect(editor.toBBCode('<font face="Arial">text</font>')).toBe('[font=Arial]text[/font]');
		expect(editor.toBBCode('<span style="font-family:Arial">text</span>')).toBe('[font=Arial]text[/font]');
	});
});
