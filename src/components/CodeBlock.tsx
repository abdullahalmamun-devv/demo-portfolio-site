import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

export interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  maxHeightClass?: string;
  className?: string;
}

type TokenKind = "plain" | "comment" | "string" | "keyword" | "number" | "key";

interface Token {
  kind: TokenKind;
  value: string;
}

const KEYWORDS = new Set([
  "import",
  "export",
  "from",
  "const",
  "let",
  "var",
  "async",
  "await",
  "function",
  "return",
  "if",
  "else",
  "try",
  "catch",
  "finally",
  "interface",
  "type",
  "new",
  "throw",
  "true",
  "false",
  "null",
  "undefined",
  "sudo",
  "ufw",
  "docker",
  "npx",
  "bunx",
  "pnpm",
]);

const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: "text-[var(--code-text)]",
  comment: "text-[var(--code-comment)]",
  string: "text-[var(--code-string)]",
  keyword: "text-[var(--code-keyword)]",
  number: "text-[var(--code-number)]",
  key: "text-[var(--code-key)]",
};

function isIdentStart(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_" || ch === "$";
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9");
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function pushToken(tokens: Token[], kind: TokenKind, value: string) {
  if (!value) return;
  const prev = tokens[tokens.length - 1];
  if (prev && prev.kind === kind) {
    prev.value += value;
  } else {
    tokens.push({ kind, value });
  }
}

function tokenizeCode(code: string, language?: string): Token[][] {
  const lang = (language ?? "").toLowerCase();
  const isYaml = lang === "yaml" || lang === "yml";
  const supportsHashComment =
    isYaml ||
    lang === "bash" ||
    lang === "sh" ||
    lang === "shell" ||
    lang === "zsh" ||
    lang === "python" ||
    lang === "py" ||
    lang === "env" ||
    lang === "dockerfile";
  const supportsSlashComment = !supportsHashComment;

  const lines = code.split("\n");
  let inBlockComment = false;

  return lines.map((line) => {
    const tokens: Token[] = [];
    let i = 0;
    const len = line.length;

    if (inBlockComment) {
      const endIdx = line.indexOf("*/");
      if (endIdx === -1) {
        pushToken(tokens, "comment", line);
        return tokens;
      }
      pushToken(tokens, "comment", line.slice(0, endIdx + 2));
      i = endIdx + 2;
      inBlockComment = false;
    }

    // YAML leading key highlight (e.g. "  subsdrop-api:" or "    - /tmp:...")
    if (isYaml && i === 0) {
      const yamlKeyMatch = /^(\s*)(- )?([A-Za-z_][\w.-]*)(\s*:)/.exec(line);
      if (yamlKeyMatch) {
        const [, indent, dash, key, colon] = yamlKeyMatch;
        if (indent) pushToken(tokens, "plain", indent);
        if (dash) pushToken(tokens, "plain", dash);
        pushToken(tokens, "key", key);
        pushToken(tokens, "plain", colon);
        i = yamlKeyMatch[0].length;
      }
    }

    while (i < len) {
      const ch = line[i];
      const next = i + 1 < len ? line[i + 1] : "";

      // Block comment start /* ... */
      if (supportsSlashComment && ch === "/" && next === "*") {
        const endIdx = line.indexOf("*/", i + 2);
        if (endIdx === -1) {
          pushToken(tokens, "comment", line.slice(i));
          inBlockComment = true;
          break;
        }
        pushToken(tokens, "comment", line.slice(i, endIdx + 2));
        i = endIdx + 2;
        continue;
      }

      // Line comment //
      if (supportsSlashComment && ch === "/" && next === "/") {
        pushToken(tokens, "comment", line.slice(i));
        break;
      }

      // Hash comment # (at start of line or preceded by whitespace)
      if (supportsHashComment && ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
        pushToken(tokens, "comment", line.slice(i));
        break;
      }

      // Strings: "...", '...', `...`
      if (ch === '"' || ch === "'" || ch === "`") {
        const quote = ch;
        let j = i + 1;
        while (j < len) {
          if (line[j] === "\\" && j + 1 < len) {
            j += 2;
            continue;
          }
          if (line[j] === quote) {
            j += 1;
            break;
          }
          j += 1;
        }
        pushToken(tokens, "string", line.slice(i, j));
        i = j;
        continue;
      }

      // Numbers (not immediately preceded by identifier char)
      if (isDigit(ch) && (i === 0 || !isIdentPart(line[i - 1]))) {
        let j = i + 1;
        while (
          j < len &&
          (isDigit(line[j]) ||
            line[j] === "." ||
            line[j] === "_" ||
            line[j] === "x" ||
            line[j] === "X" ||
            (line[j] >= "a" && line[j] <= "f") ||
            (line[j] >= "A" && line[j] <= "F"))
        ) {
          j += 1;
        }
        // Only highlight if token is strictly a numeric literal (decimal, underscore-sep, float, or 0x hex)
        const slice = line.slice(i, j);
        if (/^(?:0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?)$/.test(slice)) {
          pushToken(tokens, "number", slice);
          i = j;
          continue;
        }
      }

      // Identifiers & Keywords
      if (isIdentStart(ch)) {
        let j = i + 1;
        while (j < len && isIdentPart(line[j])) {
          j += 1;
        }
        const word = line.slice(i, j);
        // Avoid highlighting property names after '.' as keywords (e.g. res.return)
        const precededByDot = i > 0 && line[i - 1] === ".";
        if (!precededByDot && KEYWORDS.has(word)) {
          pushToken(tokens, "keyword", word);
        } else {
          pushToken(tokens, "plain", word);
        }
        i = j;
        continue;
      }

      pushToken(tokens, "plain", ch);
      i += 1;
    }

    return tokens;
  });
}

export function CodeBlock({
  code,
  language,
  filename,
  maxHeightClass,
  className = "",
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tokenizedLines = useMemo(() => tokenizeCode(code, language), [code, language]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      toast.error("Clipboard unavailable in this browser");
      return;
    }

    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Snippet copied");

      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 2000);
    } catch {
      toast.error("Failed to copy snippet");
    }
  };

  const headerLabel = filename || (language ? language.toUpperCase() : "CODE");

  return (
    <div
      className={`overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--code-bg)] ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--code-header)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="truncate font-mono text-xs text-[var(--foreground-secondary)]">
            {headerLabel}
          </span>
          {filename && language ? (
            <span className="shrink-0 rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
              {language}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "Snippet copied" : "Copy code snippet"}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-blue)]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--status-emerald)]" aria-hidden />
              <span className="text-[var(--status-emerald)]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <pre
        className={`overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[var(--code-text)] ${
          maxHeightClass ? `overflow-y-auto ${maxHeightClass}` : ""
        }`.trim()}
      >
        <code className="block">
          {tokenizedLines.map((tokens, lineIdx) => (
            <span key={lineIdx} className="block min-h-[1.5em]">
              {tokens.length === 0
                ? "\n"
                : tokens.map((token, tokenIdx) => (
                    <span key={tokenIdx} className={TOKEN_CLASS[token.kind]}>
                      {token.value}
                    </span>
                  ))}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
