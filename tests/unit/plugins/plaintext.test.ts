import { describe, it, expect } from 'vitest';
import PluginManager from 'src/lib/PluginManager.js';
import 'src/plugins/plaintext.js';

describe('plugins/plaintext', () => {
	const create = (opts = {}) => {
		const editor = { commands: {}, opts };
		const plugin = new PluginManager.plugins.plaintext();
		plugin.init.call(editor);

		return { editor, plugin };
	};

	it('keeps the text and removes the HTML', () => {
		const data = { html: '<b>text</b>', text: 'text' };
		create().plugin.signalPasteRaw(data);

		expect(data).toEqual({ html: null, text: 'text' });
	});

	it('gets the text of the HTML when there is no text', () => {
		const data = { html: '<p>one<br></p><p>two<br>three</p>' };
		create().plugin.signalPasteRaw(data);

		expect(data.html).toBeNull();
		expect(data.text).toBe('one\ntwo\nthree');
	});

	it('the button toggles the plain text mode', () => {
		const { editor, plugin } = create({ plaintext: { addButton: true, enabled: false } });
		const data = { html: '<b>text</b>', text: 'text' };

		expect(editor.commands.pastetext.state()).toBe(0);
		plugin.signalPasteRaw(data);
		expect(data.html).toBe('<b>text</b>');

		editor.commands.pastetext.exec();

		expect(editor.commands.pastetext.state()).toBe(1);
		plugin.signalPasteRaw(data);
		expect(data.html).toBeNull();
	});
});
