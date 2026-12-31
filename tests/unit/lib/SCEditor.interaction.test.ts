import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';

describe('lib/SCEditor - interaction', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	let editor;
	let textarea;

	const container = () => $fixture.querySelector('.sceditor-container');
	const body = () => editor.getBody();

	const createEditor = (options = {}, value = '') => {
		textarea = document.createElement('textarea');
		textarea.value = value;
		$fixture.replaceChildren(textarea);
		editor = new SCEditor(textarea, { width: 400, height: 200, ...options });
	};

	const select = async (selector, collapse) => {
		// the first focus moves the cursor, so it has to be before the selection
		editor.focus();

		const node = body().querySelector(selector);
		const range = body().ownerDocument.createRange();
		range.selectNodeContents(node);
		if (collapse) {
			range.collapse(true);
		}
		editor.getRangeHelper().selectRange(range);

		// the editor is told about the new selection later
		await vi.waitFor(() => expect(node.contains(editor.currentNode())).toBe(true));
	};

	/** keyCode (which) cannot be set by the constructor in all browsers. */
	const key = (element, type, which, init = {}) => {
		const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
		Object.defineProperty(event, 'which', { value: which });
		element.dispatchEvent(event);

		return event;
	};

	beforeEach(() => {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;
	});

	afterEach(() => {
		vi.useRealTimers();
		editor?.destroy();
		editor = null;
	});

	describe('resize grip', () => {
		const mouse = (element, type, pageX, pageY) =>
			element.dispatchEvent(new MouseEvent(type, { clientX: pageX, clientY: pageY, bubbles: true }));

		const drag = (x, y) => {
			mouse($fixture.querySelector('.sceditor-grip'), 'mousedown', 100, 100);
			expect(container().classList.contains('resizing')).toBe(true);

			mouse(document, 'mousemove', 100 + x, 100 + y);
			mouse(document, 'mouseup', 100 + x, 100 + y);
			expect(container().classList.contains('resizing')).toBe(false);
		};

		const limits = {
			resizeEnabled: true,
			resizeWidth: true,
			resizeHeight: true,
			resizeMinWidth: 300,
			resizeMaxWidth: 500,
			resizeMinHeight: 150,
			resizeMaxHeight: 300
		};

		it.each([
			['by the distance', 50, 40, 450, 240],
			['up to the maximum', 900, 900, 500, 300],
			['down to the minimum', -900, -900, 300, 150]
		])('resizes the editor %s', (_, x, y, width, height) => {
			createEditor(limits);
			drag(x, y);

			expect(editor.dimensions()).toEqual({ width, height });

			// the mouse button is up
			mouse(document, 'mousemove', 0, 0);
			expect(editor.dimensions()).toEqual({ width, height });
		});

		it('drags to the other side in a right-to-left editor', () => {
			createEditor({ ...limits, rtl: true });
			drag(-50, 0);

			expect(editor.width()).toBe(450);
		});

		it('keeps a side that must not be resized', () => {
			createEditor({ ...limits, resizeWidth: false });
			drag(50, 40);

			expect(editor.dimensions()).toEqual({ width: 400, height: 240 });
		});
	});

	describe('expandToContent()', () => {
		const tall = '<div style="height:1000px">text</div>';

		it('expands up to the maximum height', () => {
			createEditor({ resizeMaxHeight: 350 });
			body().innerHTML = tall;
			editor.expandToContent();

			expect(editor.height()).toBe(350);
		});

		it('can ignore the maximum height', () => {
			createEditor({ resizeMaxHeight: 350 });
			body().innerHTML = tall;
			editor.expandToContent(true);

			expect(editor.height()).toBeGreaterThan(1000);
		});

		it('autoExpand expands after an input', async () => {
			createEditor({ autoExpand: true, resizeMaxHeight: 350 });
			body().innerHTML = tall;
			body().dispatchEvent(new Event('input'));

			await vi.waitFor(() => expect(editor.height()).toBe(350));
		});
	});

	describe('clipboard', () => {
		const clipboard = (type, data = {}) => {
			const clipboardData = new DataTransfer();
			Object.keys(data).forEach(mime => clipboardData.setData(mime, data[mime]));
			const event = new ClipboardEvent(type, { clipboardData, bubbles: true, cancelable: true });
			body().dispatchEvent(event);

			return event;
		};

		it('copies the selection with its inline parents', async () => {
			createEditor();
			body().innerHTML = '<p>a <b><i>text</i></b></p>';
			await select('i');

			const event = clipboard('copy');

			expect(event.defaultPrevented).toBe(true);
			expect(event.clipboardData.getData('text/html')).toBe('<b><i>text</i></b>');
			expect(event.clipboardData.getData('text/plain')).toBe('text');
			expect(body().textContent).toBe('a text');
		});

		it('cut removes the selection', async () => {
			createEditor();
			body().innerHTML = '<p>a <b>text</b></p>';
			await select('b');

			expect(clipboard('cut').clipboardData.getData('text/plain')).toBe('text');
			expect(body().textContent).toBe('a ');
		});

		it('pastes sanitized HTML', async () => {
			createEditor({ enablePasteFiltering: false }, '<p>x</p>');
			await select('p');

			const event = clipboard('paste', { 'text/html': '<b onclick="a()">text</b>', 'text/plain': 'text' });

			expect(event.defaultPrevented).toBe(true);
			expect(body().querySelector('b').attributes.length).toBe(0);
			expect(body().querySelector('b').textContent).toBe('text');
		});

		it('pastes text as text', async () => {
			createEditor({}, '<p>x</p>');
			await select('p');
			clipboard('paste', { 'text/plain': '<b>text</b>' });

			expect(body().querySelector('b')).toBeNull();
			expect(body().textContent).toContain('<b>text</b>');
		});
	});

	describe('shortcuts', () => {
		it('runs a handler and removes it', () => {
			createEditor();
			const handler = vi.fn(() => false);
			editor.addShortcut('Ctrl+Alt+K', handler);

			expect(key(body(), 'keydown', 75, { ctrlKey: true, altKey: true }).defaultPrevented).toBe(true);
			expect(handler).toHaveBeenCalledOnce();

			editor.removeShortcut('ctrl+alt+k');

			expect(key(body(), 'keydown', 75, { ctrlKey: true, altKey: true }).defaultPrevented).toBe(false);
			expect(handler).toHaveBeenCalledOnce();
		});

		it.each([
			['ctrl+shift+!', 49],
			['ctrl+shift+1', 97],
			['ctrl+shift+f5', 116]
		])('knows %s', (shortcut, which) => {
			createEditor();
			const handler = vi.fn();
			editor.addShortcut(shortcut, handler);
			key(body(), 'keydown', which, { ctrlKey: true, shiftKey: true });

			expect(handler).toHaveBeenCalledOnce();
		});

		it('runs the command of a button', () => {
			createEditor({ toolbar: 'source' });
			editor.addShortcut('ctrl+k', 'source');

			expect(key(body(), 'keydown', 75, { ctrlKey: true }).defaultPrevented).toBe(true);
			expect(editor.sourceMode()).toBe(true);
		});
	});

	describe('block formatting', () => {
		const html = '<blockquote class="q" style="color: red"><b>text</b></blockquote>';

		it('a backspace at the start removes the style of the block', async () => {
			createEditor({ disableBlockRemove: false });
			body().innerHTML = html;
			await select('b', true);

			expect(key(body(), 'keydown', 8).defaultPrevented).toBe(true);
			expect(body().querySelector('blockquote')).toBeNull();
			expect(body().querySelector('p').className).toBe('');
			expect(body().querySelector('p').textContent).toBe('text');
		});

		it('a backspace after some text keeps the block', async () => {
			createEditor({ disableBlockRemove: false });
			body().innerHTML = `${html.replace('<b>', 'some <b>')}`;
			await select('b', true);

			expect(key(body(), 'keydown', 8).defaultPrevented).toBe(false);
			expect(body().querySelector('blockquote')).not.toBeNull();
		});

		it('disableBlockRemove keeps the block', async () => {
			createEditor({ disableBlockRemove: true });
			body().innerHTML = html;
			await select('b', true);

			expect(key(body(), 'keydown', 8).defaultPrevented).toBe(false);
			expect(body().querySelector('blockquote')).not.toBeNull();
		});

		it('clearBlockFormatting() ignores the body', () => {
			createEditor();
			body().className = 'keep';

			expect(editor.clearBlockFormatting(body())).toBe(editor);
			expect(body().className).toBe('keep');
		});
	});

	describe('events', () => {
		it.each([
			['blur', 'blur'],
			['focus', 'focus'],
			['keyDown', 'keydown'],
			['keyPress', 'keypress'],
			['keyUp', 'keyup']
		])('%s() binds a handler', (method, type) => {
			createEditor();
			const handler = vi.fn();

			expect([editor, undefined]).toContain(editor[method](handler));
			body().dispatchEvent(new Event(type));

			expect(handler).toHaveBeenCalledOnce();
		});

		it('selectionChanged() and nodeChanged() are called when the cursor moves', async () => {
			createEditor();
			const selection = vi.fn();
			const node = vi.fn();
			body().innerHTML = '<p>a</p><p><b>text</b></p>';
			await select('p');
			editor.selectionChanged(selection);
			editor.nodeChanged(node);
			await select('b');

			expect(selection).toHaveBeenCalled();
			expect(node).toHaveBeenCalled();
		});

		it('valueChanged() is called after a composition, a space and a pause', () => {
			createEditor();
			vi.useFakeTimers();
			const handler = vi.fn();
			editor.valueChanged(handler);

			const type = (text, which) => {
				body().innerHTML = `<p>${text}</p>`;
				key(body(), 'keyup', which);
			};

			type('a', 65);
			expect(handler).toHaveBeenCalledTimes(0);
			vi.advanceTimersByTime(1500);
			expect(handler).toHaveBeenCalledTimes(1);

			type('a ', 32);
			expect(handler).toHaveBeenCalledTimes(2);

			// the second space waits for the next character
			type('a  ', 32);
			expect(handler).toHaveBeenCalledTimes(2);
			type('a  b', 66);
			expect(handler).toHaveBeenCalledTimes(3);

			body().dispatchEvent(new CompositionEvent('compositionstart'));
			type('a  bc', 67);
			vi.advanceTimersByTime(1500);
			expect(handler).toHaveBeenCalledTimes(3);
			body().dispatchEvent(new CompositionEvent('compositionend'));
			expect(handler).toHaveBeenCalledTimes(4);
		});
	});

	it('css() sets and returns the inline CSS', () => {
		createEditor();

		expect(editor.css()).toBe('');
		expect(editor.css('body { color: rgb(1, 2, 3); }')).toBe(editor);
		expect(editor.css()).toBe('body { color: rgb(1, 2, 3); }');
		expect(getComputedStyle(body()).color).toBe('rgb(1, 2, 3)');
	});

	it('insert() wraps the selection in both modes', async () => {
		createEditor();
		body().innerHTML = '<p>text</p>';
		await select('p');
		editor.insert('<b>', '</b>');
		expect(body().querySelector('b').textContent).toContain('text');

		editor.sourceMode(true);
		editor.val('text');
		editor.getSourceEditor().setSelectionRange(0, 4);
		editor.insert('<i>', '</i>');
		expect(editor.val()).toBe('<i>text</i>');
	});

	it('shows the placeholder and updates the textarea on blur', () => {
		createEditor({ placeholder: 'Write', autoUpdate: true });

		expect(editor.getSourceEditor().placeholder).toBe('Write');
		body().innerHTML = '';
		body().dispatchEvent(new Event('blur'));
		expect(body().classList.contains('sceditor-placeholder')).toBe(true);

		body().innerHTML = '<p>text</p>';
		body().dispatchEvent(new Event('blur'));
		expect(textarea.value).toContain('text');
	});

	it('a click outside closes the dropdown', () => {
		createEditor({ toolbar: 'link' });
		$fixture.querySelector('.sceditor-button-link').click();
		expect($fixture.querySelector('.sceditor-dropdown')).not.toBeNull();

		document.body.click();
		expect($fixture.querySelector('.sceditor-dropdown')).toBeNull();
	});

	it('removes iframes that are not allowed', () => {
		createEditor({ allowedIframeUrls: [/^https:\/\/ok\.example\//] });
		editor.val('<p><iframe src="https://ok.example/1"></iframe><iframe src="https://bad.example/"></iframe></p>');

		expect([...body().querySelectorAll('iframe')].map(frame => frame.src)).toEqual(['https://ok.example/1']);
	});

	it('command.set() adds a command and remove() removes it', () => {
		expect(SCEditor.command.get('hello')).toBeNull();
		expect(SCEditor.command.set('', {})).toBe(false);

		SCEditor.command.set('hello', { exec: 'bold' });
		SCEditor.command.set('hello', { tooltip: 'Hello' });
		expect(SCEditor.command.get('hello')).toMatchObject({ exec: 'bold', tooltip: 'Hello' });

		SCEditor.command.get('hello').remove();
		expect(SCEditor.command.get('hello')).toBeNull();
	});
});
