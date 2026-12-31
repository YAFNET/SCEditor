import { createEditor } from 'prism-code-editor';
import { languages } from 'prism-code-editor/prism';

/**
 * The class of the element around the highlighted source editor
 */
export const SOURCE_CLASS = 'sceditor-source';

/**
 * The grammar of the source mode.
 *
 * Not the BBCode grammar of Prism: that one doesn't know unquoted values with
 * spaces ([quote=John Doe], [font=Times New Roman]) and highlights the BBCodes
 * in a [code] block, which are only text.
 */
languages.bbcode = {
	'code-content': {
		pattern: /(\[code(?:=[^\]\n]*)?\])[\s\S]+?(?=\[\/code\])/gi,
		lookbehind: true
	},
	'bbcode': {
		pattern: /\[(?:\*|\/?[a-z][\w-]*)(?:[\s=](?:=?[ \t]*"[^"\n]*"|[^\[\]"\n])*)?\]/i,
		inside: {
			'punctuation': /^\[\/?|\]$/g,
			'tag': /^[^\s=]+/,
			'attr-name': {
				pattern: /(\s)[\w-]+(?=\s*=)/,
				lookbehind: true
			},
			'attr-value': {
				pattern: /(=\s*)(?:"[^"]*"|[^\s"]+(?:[ \t]+[^\s"]+)*)/,
				lookbehind: true
			},
			'attr-equals': /=/
		}
	}
};

export interface SourceHighlighter {
	/** The element around the textarea, it is the one that scrolls */
	container: HTMLElement;
	textarea: HTMLTextAreaElement;
	/** Highlights the value of the textarea, needed after it was set by a script */
	update(): void;
	rtl(rtl: boolean): void;
}

/**
 * Creates a textarea with line numbers and highlighted BBCodes
 *
 * @param format The format of the editor, only bbcode is highlighted
 */
export function createSourceHighlighter(format: string): SourceHighlighter {
	const editor = createEditor(null, {
		language: format === 'bbcode' ? 'bbcode' : 'text',
		class: `${SOURCE_CLASS} font-monospace`,
		wordWrap: true,
		tabSize: 4,
		value: ''
	});
	const textarea = editor.textarea;

	// The source is mostly prose and not code: use the defaults of a textarea
	// (the spellcheck option is set on the container of the editor)
	['spellcheck', 'autocapitalize', 'autocomplete'].forEach((name) => {
		textarea.removeAttribute(name);
	});

	// Escape would remove the focus, a textarea doesn't do that
	delete editor.keyCommandMap.Escape;

	return {
		container: editor.container,
		textarea,
		update: editor.update,
		rtl: (rtl) => editor.setOptions({ rtl })
	};
}
