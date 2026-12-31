import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/formats/bbcode.js';
import 'src/plugins/mentions.js';

describe('plugins/mentions', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	let editor;

	const createEditor = (rtl) => {
		const textarea = document.createElement('textarea');
		$fixture.replaceChildren();
		$fixture.append(textarea);

		editor = new SCEditor(textarea, {
			format: 'bbcode',
			plugins: 'mentions',
			mentionsUrl: '/api/User/GetMentionUsers?users={q}',
			width: 500,
			height: 300,
			rtl
		});

		// the plugins get the ready signal when the page has loaded
		editor.pluginManager?.call?.('ready');
	};

	/** Types the name (the users are loaded by the first key, the second one shows them) and returns the list. */
	const mention = async (text) => {
		const source = editor.inSourceMode();
		const element = source ? editor.getSourceEditor() : editor.getBody();
		const doc = element.ownerDocument;

		editor.val(text);
		editor.focus();

		if (source) {
			element.setSelectionRange(text.length, text.length);
		} else {
			const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
			const node = walker.nextNode();

			doc.getSelection().collapse(node, node.length);
		}

		await vi.waitFor(() => {
			element.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX', key: 'x' }));
			// the same word is not looked up again
			element.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX', key: 'x' }));
			expect(fetch).toHaveBeenCalled();
		});

		return doc.querySelector('.user.fixed-top');
	};

	beforeEach(() => {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;

		vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
			ok: true,
			json: () => Promise.resolve([{ id: 1, name: 'Alice', avatar: '' }])
		})));
	});

	afterEach(() => {
		vi.unstubAllGlobals();

		if (editor) {
			editor.destroy();
			editor = null;
		}
	});

	it('shows the users at the left edge', async () => {
		createEditor(false);

		const lookup = await mention('@Ali');
		const body = editor.getBody().getBoundingClientRect();

		expect(parseFloat(lookup.style.left)).toBeCloseTo(body.left + 20, 0);
		expect(lookup.style.right).toBe('');
	});

	it('shows the users at the right edge in a right-to-left editor', async () => {
		createEditor(true);

		const lookup = await mention('@Ali');
		const body = editor.getBody();
		const width = body.ownerDocument.documentElement.clientWidth;

		expect(parseFloat(lookup.style.right)).toBeCloseTo(width - body.getBoundingClientRect().right + 20, 0);
		expect(lookup.style.left).toBe('');
		// the list is outside of the body that has the direction
		expect(getComputedStyle(lookup).direction).toBe('rtl');
	});

	describe('list', () => {
		const press = (key) => {
			const event = new KeyboardEvent('keydown', { key, cancelable: true });
			editor.getSourceEditor().dispatchEvent(event);

			return event;
		};

		const active = (lookup) => lookup.querySelector('.active').dataset.name;

		/** Opens the list with two users in the source mode. */
		const openList = async () => {
			fetch.mockImplementation(() => Promise.resolve({
				json: () => Promise.resolve([{ id: 1, name: 'Alice' }, { id: 2, name: 'Alina' }])
			}));
			createEditor(false);
			editor.sourceMode(true);

			await mention('@Ali');

			const lookup = $fixture.querySelector('.user.fixed-top');
			await vi.waitFor(() => {
				// another word shows the loaded users
				for (const text of ['@Al', '@Ali']) {
					editor.val(text);
					editor.getSourceEditor().setSelectionRange(text.length, text.length);
					editor.getSourceEditor().dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' }));
				}
				expect(lookup.querySelectorAll('.mention-li-nt').length).toBe(2);
			});

			return lookup;
		};

		it('the arrow keys and the mouse change the active user', async () => {
			const lookup = await openList();
			expect(active(lookup)).toBe('Alice');

			expect(press('ArrowDown').defaultPrevented).toBe(true);
			expect(active(lookup)).toBe('Alina');

			press('ArrowDown');
			expect(active(lookup)).toBe('Alice');

			press('ArrowUp');
			expect(active(lookup)).toBe('Alina');

			lookup.querySelector('[data-name="Alice"]').dispatchEvent(new MouseEvent('mouseenter'));
			expect(active(lookup)).toBe('Alice');
		});

		it('Escape and a text without a mention hide the list', async () => {
			const lookup = await openList();
			const source = editor.getSourceEditor();

			source.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape' }));
			expect(lookup.hasAttribute('hidden')).toBe(true);
			// the keys are for the text again
			expect(press('ArrowDown').defaultPrevented).toBe(false);

			editor.val('text');
			source.setSelectionRange(4, 4);
			source.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' }));
			expect(lookup.hasAttribute('hidden')).toBe(true);
		});

		it('Enter inserts the active user', async () => {
			const lookup = await openList();

			press('ArrowDown');
			press('Enter');

			expect(editor.val()).toContain('[userlink]Alina[/userlink]');
			expect(lookup.hasAttribute('hidden')).toBe(true);
		});
	});
});
