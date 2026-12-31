import { describe, it, expect, afterEach } from 'vitest';
import 'src/sceditor.js';

describe('icons/fontawesome', () => {
	const $fixture = document.getElementById('qunit-module-fixture');

	afterEach(() => $fixture.replaceChildren());

	it('creates the icons it knows', () => {
		const icons = new sceditor.icons.fontawesome();

		expect(icons.create('bold').className).toBe('fa-solid fa-bold');
		expect(icons.create('unknown')).toBeUndefined();
	});

	it('shows the color of the text at the cursor', () => {
		const icons = new sceditor.icons.fontawesome();
		const bar = icons.create('color').querySelector('.sce-color');
		const node = { ownerDocument: { queryCommandValue: () => 'rgb(255, 0, 0)' } };

		icons.update(false, node);
		expect(bar.style.backgroundColor).toBe('rgb(255, 0, 0)');

		icons.update(true, node);
		expect(bar.style.backgroundColor.toLowerCase()).toBe('currentcolor');
	});

	it('mirrors the grip in a right-to-left editor', () => {
		const icons = new sceditor.icons.fontawesome();
		const grip = icons.create('grip');

		icons.rtl(true);
		expect(grip.style.transform).toBe('scaleX(-1)');

		icons.rtl(false);
		expect(grip.style.transform).toBe('');
	});

	it('sceditor.create() makes an editor with the icons once', () => {
		const textarea = document.createElement('textarea');
		$fixture.append(textarea);

		sceditor.create(textarea, { icons: 'fontawesome', toolbar: 'bold' });

		const editor = sceditor.instance(textarea);
		expect($fixture.querySelector('.sceditor-button-bold .fa-bold')).not.toBeNull();

		// the source editor of an editor does not get its own editor
		sceditor.create(editor.getSourceEditor());
		expect($fixture.querySelectorAll('.sceditor-container').length).toBe(1);

		editor.destroy();
	});
});
