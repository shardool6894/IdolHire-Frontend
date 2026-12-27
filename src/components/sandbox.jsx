import { useTheme } from "../theme.js";
import CodeMirror, { keymap } from "@uiw/react-codemirror";
import { indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";

// Module-level so the extension arrays keep the same identity between renders.
const TAB = keymap.of([indentWithTab]);
const EXTENSIONS = {
  javascript: [javascript(), TAB],
  python: [python(), TAB],
  java: [java(), TAB],
  cpp: [cpp(), TAB],
};

// Code editor with syntax highlighting. Keyboard note: Tab indents here; press Esc then Tab to move focus out.
export default function CodeEditor({ value = "", onChange, language, height = "340px" }) {
  const theme = useTheme();
  return (
    <CodeMirror
      value={value}
      height={height}
      theme={theme}
      extensions={EXTENSIONS[language] ?? [TAB]}
      onChange={onChange}
      basicSetup={{ tabSize: 2 }}
    />
  );
}
