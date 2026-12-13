"use client";

import React, { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { rust } from "@codemirror/lang-rust";
import { EditorView } from "@codemirror/view";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { PreferredLanguage } from "@/types/monodot";

const monodotEditorTheme = EditorView.theme(
  {
    "&": {
      backgroundColor: "#09090c",
      color: "#f4f4f5",
      fontSize: "13px",
      fontFamily:
        "var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    },
    ".cm-scroller": {
      lineHeight: "1.65",
      fontFamily: "inherit",
    },
    ".cm-content": {
      caretColor: "#fafafa",
      padding: "14px 0",
    },
    ".cm-cursor, .cm-dropCursor": {
      borderLeftColor: "#fafafa",
      borderLeftWidth: "2px",
    },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
      {
        backgroundColor: "rgba(56, 189, 248, 0.22)",
      },
    ".cm-activeLine": {
      backgroundColor: "rgba(255, 255, 255, 0.03)",
    },
    ".cm-gutters": {
      backgroundColor: "#0b0b0f",
      color: "#52525b",
      borderRight: "1px solid rgba(255, 255, 255, 0.06)",
      paddingRight: "6px",
      userSelect: "none",
    },
    ".cm-lineNumbers .cm-gutterElement": {
      minWidth: "36px",
      paddingLeft: "10px",
      paddingRight: "8px",
      fontSize: "11.5px",
    },
    ".cm-activeLineGutter": {
      backgroundColor: "rgba(255, 255, 255, 0.04)",
      color: "#e4e4e7",
    },
    ".cm-foldGutter .cm-gutterElement": {
      color: "#52525b",
      paddingLeft: "2px",
      paddingRight: "4px",
    },
    ".cm-matchingBracket": {
      backgroundColor: "rgba(56, 189, 248, 0.2)",
      outline: "1px solid rgba(56, 189, 248, 0.45)",
      borderRadius: "2px",
    },
    ".cm-placeholder": {
      color: "#52525b",
    },
    "&.cm-focused": {
      outline: "none",
    },
  },
  { dark: true }
);

const monodotHighlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.moduleKeyword], color: "#38bdf8" },
  { tag: [t.meta, t.processingInstruction, t.macroName], color: "#fb7185" },
  { tag: [t.typeName, t.standard(t.typeName), t.className], color: "#2dd4bf" },
  { tag: [t.string, t.special(t.string), t.character], color: "#34d399" },
  { tag: [t.number, t.integer, t.float, t.bool, t.null, t.atom], color: "#fbbf24" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName))], color: "#fde68a" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "#6b7280", fontStyle: "italic" },
  { tag: [t.operator, t.punctuation, t.separator, t.bracket, t.brace, t.paren, t.squareBracket], color: "#a1a1aa" },
  { tag: [t.variableName, t.propertyName, t.attributeName], color: "#f4f4f5" },
  { tag: [t.namespace], color: "#7dd3fc" },
]);

function getLanguageExtension(language: PreferredLanguage) {
  switch (language) {
    case "Python 3":
      return python();
    case "Java":
      return java();
    case "Rust":
      return rust();
    case "C++20":
    default:
      return cpp();
  }
}

interface MonodotCodeEditorProps {
  value: string;
  language: PreferredLanguage;
  onChange?: (next: string) => void;
  readOnly?: boolean;
  minHeight?: string;
  maxHeight?: string;
  height?: string;
  fontSize?: number;
  placeholder?: string;
  className?: string;
}

export function MonodotCodeEditor({
  value,
  language,
  onChange,
  readOnly = false,
  minHeight = "320px",
  maxHeight,
  height,
  fontSize = 13,
  placeholder,
  className = "",
}: MonodotCodeEditorProps) {
  const extensions = useMemo(
    () => [
      getLanguageExtension(language),
      syntaxHighlighting(monodotHighlightStyle),
      indentUnit.of("    "),
      EditorView.lineWrapping,
      EditorView.theme({
        "&": { fontSize: `${fontSize}px`, height: height ? "100%" : "auto" },
        ".cm-scroller": { overflow: "auto" },
      }),
    ],
    [language, fontSize, height]
  );

  return (
    <div className={`bg-[#09090c] ${height ? "h-full" : ""} ${className}`}>
      <CodeMirror
        value={value}
        onChange={onChange}
        theme={monodotEditorTheme}
        extensions={extensions}
        readOnly={readOnly}
        editable={!readOnly}
        placeholder={placeholder}
        height={height}
        minHeight={height ? undefined : minHeight}
        maxHeight={height ? undefined : maxHeight}
        className={height ? "h-full" : undefined}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLineGutter: !readOnly,
          highlightActiveLine: !readOnly,
          foldGutter: true,
          bracketMatching: true,
          closeBrackets: !readOnly,
          autocompletion: !readOnly,
          indentOnInput: true,
          tabSize: 4,
        }}
      />
    </div>
  );
}
