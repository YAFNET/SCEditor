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
});
