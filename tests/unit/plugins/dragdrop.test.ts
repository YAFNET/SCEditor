import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';
import 'src/plugins/dragdrop.js';

describe('plugins/dragdrop', () => {
	const $fixture = document.getElementById('qunit-module-fixture');
	const file = new File(['x'], 'a.png', { type: 'image/png' });
	let editor;
	let handleFile;

	const container = () => $fixture.querySelector('.sceditor-container');
	const cover = () => $fixture.querySelector('.sceditor-dnd-cover');

	const createEditor = (dragdrop) => {
		const textarea = document.createElement('textarea');
		$fixture.replaceChildren(textarea);

		editor = new SCEditor(textarea, { plugins: 'dragdrop', dragdrop });

		// the plugins get the ready signal when the page has loaded
		if (!cover()) {
			editor.pluginManager?.call?.('ready');
		}
	};

	const drag = (type, dataTransfer) => {
		const event = new Event(type, { bubbles: true, cancelable: true });
		event.dataTransfer = dataTransfer;
		container().dispatchEvent(event);

		return event;
	};

	beforeEach(() => {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;
		handleFile = vi.fn();
	});

	afterEach(() => {
		editor.destroy();
	});

	it('shows the cover while a file is dragged over the editor', async () => {
		createEditor({ handleFile });
		await vi.waitFor(() => expect(cover()).not.toBeNull());

		expect(drag('dragover', { files: [file] }).defaultPrevented).toBe(true);
		expect(cover().style.display).toBe('block');
		expect(container().classList.contains('dnd')).toBe(true);

		drag('dragleave', { files: [] });
		expect(cover().style.display).toBe('none');
		expect(container().classList.contains('dnd')).toBe(false);
	});

	it('leaves dragged text to the browser', async () => {
		createEditor({ handleFile });
		await vi.waitFor(() => expect(cover()).not.toBeNull());

		const text = { files: [], items: [{ kind: 'string' }] };

		expect(drag('dragover', text).defaultPrevented).toBe(false);
		expect(drag('drop', text).defaultPrevented).toBe(false);
		expect(cover().style.display).toBe('none');
		expect(handleFile).not.toHaveBeenCalled();
	});

	it('replaces the placeholder of a dropped file with the HTML', async () => {
		createEditor({ handleFile });
		await vi.waitFor(() => expect(cover()).not.toBeNull());

		drag('drop', { files: [file] });
		expect(handleFile).toHaveBeenCalledWith(file, expect.any(Function));

		const holder = handleFile.mock.calls[0][1]();
		expect(editor.getBody().querySelector('img.sceditor-ignore')).not.toBeNull();

		holder.insert('<b onclick="x()">done</b>');
		expect(editor.getBody().querySelector('img.sceditor-ignore')).toBeNull();
		expect(editor.getBody().querySelector('b').outerHTML).toBe('<b>done</b>');
	});

	it('removes the placeholder when the upload is cancelled', async () => {
		createEditor({ handleFile });
		await vi.waitFor(() => expect(cover()).not.toBeNull());

		drag('drop', { files: [file] });
		handleFile.mock.calls[0][1]().cancel();

		expect(editor.getBody().querySelector('img')).toBeNull();
	});

	it.each([
		[undefined, 1],
		[true, 1],
		[false, 0]
	])('handles a pasted file with handlePaste %s', async (handlePaste, calls) => {
		createEditor(handlePaste === undefined ? { handleFile } : { handleFile, handlePaste });
		await vi.waitFor(() => expect(cover()).not.toBeNull());

		const data = new DataTransfer();
		data.items.add(file);
		editor.getBody().dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, cancelable: true }));

		expect(handleFile).toHaveBeenCalledTimes(calls);
	});

	it('does nothing without a file handler', () => {
		createEditor({});

		expect(cover()).toBeNull();
		expect(drag('dragover', { files: [file] }).defaultPrevented).toBe(false);
	});
});
