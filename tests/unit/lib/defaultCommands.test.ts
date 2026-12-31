import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';

describe('lib/defaultCommands', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	let editor;

	const dropdown = () => $fixture.querySelector('.sceditor-dropdown');
	const body = () => editor.getBody();

	const createEditor = (options = {}) => {
		const textarea = document.createElement('textarea');
		$fixture.replaceChildren();
		$fixture.append(textarea);

		editor = new SCEditor(textarea, {
			toolbar: Object.keys(defaultCommands).join(','),
			...options
		});
	};

	/** Clicks the button of the command and returns its dropdown. */
	const open = (command) => {
		$fixture.querySelector(`.sceditor-button-${command}`).click();

		return dropdown();
	};

	/** Opens the dialog, fills in the fields and clicks the insert button. */
	const submit = (command, fields) => {
		const dialog = open(command);

		Object.keys(fields).forEach(id => {
			dialog.querySelector(`#${id}`).value = fields[id];
		});
		dialog.querySelector('.button').click();
	};

	const selectText = async (html, selector) => {
		body().innerHTML = html;
		// the first focus moves the cursor, so it has to be before the selection
		editor.focus();

		const node = body().querySelector(selector);
		const range = body().ownerDocument.createRange();
		range.selectNodeContents(node);
		editor.getRangeHelper().selectRange(range);

		// the editor is told about the new selection later
		await vi.waitFor(() => expect(node.contains(editor.currentNode())).toBe(true));
	};

	beforeEach(() => {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;
		createEditor();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
		editor.destroy();
		document.getElementById('qunit-fixture').replaceChildren();
	});

	describe('formatting', () => {
		it('mark wraps the selected text', async () => {
			await selectText('<p>some text</p>', 'p');
			open('mark');

			expect(body().querySelector('mark').textContent).toBe('some text');
		});

		it.each([
			['bulletlist', 'ul'],
			['orderedlist', 'ol']
		])('%s puts the selected text in a list', async (command, tag) => {
			await selectText('<p>item</p>', 'p');
			open(command);

			expect(body().querySelector(`${tag} > li`).textContent).toBe('item');
		});

		it('font sets the selected font', async () => {
			await selectText('<p>text</p>', 'p');

			const option = open('font').querySelector('[data-font]');
			const font = option.dataset.font;
			option.click();

			expect(dropdown()).toBeNull();
			expect(body().querySelector('font').face.replace(/"/g, '')).toBe(font);
		});

		it('size sets the selected size in percent', async () => {
			await selectText('<p>text</p>', 'p');

			const option = open('size').querySelector('[data-size="7"]');
			const size = option.querySelector('span').style.fontSize;
			option.click();

			expect(dropdown()).toBeNull();
			expect(body().querySelector('span').style.fontSize).toBe(size);
			expect(body().querySelector('span').textContent).toContain('text');
		});

		it('color sets the selected color', async () => {
			await selectText('<p>text</p>', 'p');

			// not the first one: black is the color the text already has
			const option = [...open('color').querySelectorAll('[data-color]')]
				.find(link => /^#(?!000)/.test(link.dataset.color));
			option.click();

			expect(dropdown()).toBeNull();
			expect(body().querySelector('font').color).toBe(option.dataset.color.toLowerCase());
		});

		it.each(['left', 'right'])('%s is active for text aligned to that side only', (side) => {
			const other = side === 'left' ? 'right' : 'left';
			const state = defaultCommands[side].state;
			const node = document.createElement('p');
			node.textContent = 'text';
			document.getElementById('qunit-fixture').append(node);

			node.style.textAlign = side;
			expect(state(node.firstChild)).toBe(true);

			node.style.textAlign = other;
			expect(state(node)).toBe(false);

			// start is the left side of left-to-right text and the right side of right-to-left text
			node.style.textAlign = 'start';
			expect(state(node)).toBe(side === 'left');

			node.style.direction = 'rtl';
			expect(state(node)).toBe(side === 'right');

			expect(state(null)).toBeUndefined();
		});
	});

	describe('dialogs', () => {
		it('pastetext inserts the text without formatting', () => {
			submit('pastetext', { txt: '<b>text</b>' });

			expect(body().textContent).toContain('<b>text</b>');
			expect(body().querySelector('b')).toBeNull();
			expect(dropdown()).toBeNull();
		});

		it('table inserts the rows and columns', () => {
			submit('table', { rows: '2', cols: '3' });

			expect(body().querySelectorAll('tr').length).toBe(2);
			expect(body().querySelectorAll('td').length).toBe(6);
			expect(dropdown()).toBeNull();
		});

		it.each([['0', '2'], ['2', '0'], ['101', '2'], ['2', '101']])(
			'table does not insert %s rows and %s columns', (rows, cols) => {
				submit('table', { rows, cols });

				expect(body().querySelector('table')).toBeNull();
				expect(dropdown()).not.toBeNull();
			}
		);

		it('code inserts a block with the selected language', () => {
			const option = open('code').querySelector('[data-language]');
			const language = option.dataset.language;
			option.click();

			expect(body().querySelector('pre > code').className).toBe(`lang-${language}`);
		});

		it('note inserts the escaped text with the selected type', () => {
			const dialog = open('note');
			const type = dialog.querySelector('#type').options[1].value;
			dialog.querySelector('#type').value = type;
			dialog.querySelector('#txt').value = '<i>note</i>';
			dialog.querySelector('.button').click();

			const note = body().querySelector('.alert');

			expect(note.classList.contains(`alert-${type}`)).toBe(true);
			expect(note.textContent).toBe('<i>note</i>');
		});

		it('image inserts the image with its description', () => {
			submit('image', { link: 'https://example.com/a.png', des: 'a "quoted" text' });

			const img = body().querySelector('img');

			expect(img.getAttribute('src')).toBe('https://example.com/a.png');
			expect(img.alt).toBe('a "quoted" text');
		});

		it('image does not insert a script URL', () => {
			submit('image', { link: 'javascript:alert(1)' });

			expect(body().innerHTML).not.toContain('src="javascript:');
		});

		it.each([
			['email', { email: 'a@example.com' }, 'mailto:a@example.com', 'a@example.com'],
			['email', { email: 'a@example.com', des: 'Alice' }, 'mailto:a@example.com', 'Alice'],
			['link', { link: 'https://example.com/' }, 'https://example.com/', 'https://example.com/'],
			['link', { link: 'https://example.com/', des: '<Example>' }, 'https://example.com/', '<Example>']
		])('%s inserts a link for %o', (command, fields, href, text) => {
			submit(command, fields);

			const link = body().querySelector('a');

			expect(link.getAttribute('href')).toBe(href);
			expect(link.textContent).toBe(text);
		});

		it.each([
			['email', { email: 'a@example.com' }, 'mailto:a@example.com'],
			['link', { link: 'https://example.com/' }, 'https://example.com/']
		])('%s links the selected text', async (command, fields, href) => {
			await selectText('<p>some text</p>', 'p');
			submit(command, fields);

			const link = body().querySelector('a');

			expect(link.getAttribute('href')).toBe(href);
			expect(link.textContent).toBe('some text');
		});

		it.each(['pastetext', 'note', 'image', 'email', 'link'])('an empty %s dialog inserts nothing', (command) => {
			const before = body().innerHTML;
			submit(command, {});

			expect(body().innerHTML).toBe(before);
			expect(dropdown()).toBeNull();
		});

		it.each([
			['vimeo', 'https://vimeo.com/12345', 'https://player.vimeo.com/video/12345'],
			['instagram', 'https://www.instagram.com/p/AbC/', 'https://www.instagram.com/p/AbC/embed/captioned/'],
			['facebook', 'https://www.facebook.com/a/posts/1',
				'https://www.facebook.com/plugins/post.php?href=https://www.facebook.com/a/posts/1'],
			['youtube', 'https://youtu.be/dQw4w9WgXcQ', 'https://youtube.com/embed/dQw4w9WgXcQ'],
			['youtube', 'dQw4w9WgXcQ', 'https://youtube.com/embed/dQw4w9WgXcQ']
		])('%s embeds %s', (command, url, src) => {
			submit(command, { link: url });

			expect(body().querySelector('iframe').getAttribute('src')).toContain(src);
			expect(dropdown()).toBeNull();
		});

		it.each(['media', 'vimeo', 'instagram', 'facebook', 'youtube'])(
			'%s marks an invalid URL until it is changed', (command) => {
				submit(command, { link: 'not a url' });

				const input = dropdown().querySelector('#link');

				expect(input.classList.contains('is-invalid')).toBe(true);
				expect(body().querySelector('iframe')).toBeNull();

				input.dispatchEvent(new Event('input'));

				expect(input.classList.contains('is-invalid')).toBe(false);
			}
		);

		it('extensions lists the BBCodes that have no toolbar button', async () => {
			vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
				json: () => Promise.resolve([{ name: 'spoiler' }, { name: 'bold', useToolbar: true }])
			})));

			const content = open('extensions');
			await vi.waitFor(() => expect(content.querySelector('[data-language]')).not.toBeNull());

			expect(content.querySelectorAll('[data-language]').length).toBe(1);
			content.querySelector('[data-language]').click();

			expect(body().textContent).toContain('[spoiler][/spoiler]');
		});

		it('albums loads the first page of the images', () => {
			const load = vi.fn();
			vi.stubGlobal('getAlbumImagesData', load);

			expect(open('albums').querySelector('#PostAlbumsListPlaceholder')).not.toBeNull();
			expect(load).toHaveBeenCalledWith(6, 0, false);
		});

		it('attachments loads the first page when the upload dialog is shown', () => {
			const load = vi.fn();
			const show = vi.fn();
			const element = document.createElement('div');
			vi.stubGlobal('getPaginationData', load);
			vi.stubGlobal('bootstrap', {
				Modal: function () {
					this.show = show;
					this._element = element;
				}
			});

			open('attachments');
			expect(show).toHaveBeenCalledOnce();
			expect(load).not.toHaveBeenCalled();

			element.dispatchEvent(new Event('shown.bs.modal'));
			expect(load).toHaveBeenCalledWith(6, 0, false);
		});
	});

	it('unlink removes the link and keeps its content', async () => {
		await selectText('<p><a href="#">some <b>text</b></a></p>', 'b');

		expect(defaultCommands.unlink.state.call(editor)).toBe(0);
		defaultCommands.unlink.exec.call(editor);

		expect(body().querySelector('a')).toBeNull();
		expect(body().querySelector('p').innerHTML).toContain('some <b>text</b>');
	});

	it('unlink is disabled outside of a link', async () => {
		await selectText('<p>text</p>', 'p');

		expect(defaultCommands.unlink.state.call(editor)).toBe(-1);
	});

	it('quote inserts the text with the escaped author', () => {
		defaultCommands.quote.exec.call(editor, null, 'message', '<Alice>');

		const quote = body().querySelector('blockquote');

		expect(quote.querySelector('cite').textContent).toBe('<Alice>');
		expect(quote.textContent).toBe('<Alice>message');
	});

	it.each([
		[new Date(2026, 0, 2, 3, 4, 5), '2026-01-02', '03:04:05'],
		[new Date(2026, 10, 12, 13, 14, 15), '2026-11-12', '13:14:15']
	])('date and time insert %s', (now, date, time) => {
		vi.useFakeTimers({ toFake: ['Date'], now });
		editor.opts.dateFormat = 'year-month-day';

		open('date');
		expect(body().textContent).toContain(date);

		open('time');
		expect(body().textContent).toContain(time);

		editor.sourceMode(true);
		editor.val('');
		defaultCommands.date.txtExec.call(editor);
		defaultCommands.time.txtExec.call(editor);
		expect(editor.val()).toBe(date + time);
	});

	it('maximize and source toggle their state', () => {
		open('maximize');
		expect(defaultCommands.maximize.state.call(editor)).toBe(true);
		defaultCommands.maximize.txtExec.call(editor);
		expect(defaultCommands.maximize.state.call(editor)).toBe(false);

		open('source');
		expect(defaultCommands.source.state.call(editor)).toBe(true);
		defaultCommands.source.txtExec.call(editor);
		expect(defaultCommands.source.state.call(editor)).toBe(false);
	});

	it.each([
		['the button of the quick reply dialog',
			'<div id="QuickReplyDialog"></div><button type="button" data-bs-save="modal"></button>'],
		['the post button', '<button type="button" formaction="/PostReply"></button>'],
		['the quick reply button', '<button type="button" id="x_QuickReply"></button>']
	])('reply clicks %s', (_, html) => {
		const onClick = vi.fn();
		const fixture = document.getElementById('qunit-fixture');
		fixture.innerHTML = html;
		fixture.querySelector('button').addEventListener('click', onClick);

		defaultCommands.reply.exec.call(editor);

		expect(onClick).toHaveBeenCalledOnce();
	});
});
