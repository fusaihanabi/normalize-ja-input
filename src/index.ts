export type NormalizeJaInputOptions = {
  /** Trim leading and trailing whitespace after normalization. */
  trim?: boolean | undefined

  /** Convert CRLF and standalone CR line endings to LF. */
  lineEndings?: "preserve" | "lf" | undefined

  /** Remove spaces and tabs from the start and end of each line. */
  trimLines?: boolean | undefined

  /** Collapse ASCII whitespace, or only spaces and tabs with "horizontal". */
  collapseSpaces?: boolean | "horizontal" | undefined

  /** Convert full-width spaces, or also no-break and narrow no-break spaces with "ascii". */
  spaces?: "preserve" | "halfwidth" | "ascii" | undefined

  /** Convert full-width digits to half-width digits. */
  digits?: "preserve" | "halfwidth" | undefined

  /** Convert full-width Latin alphabets to half-width alphabets. */
  alphabets?: "preserve" | "halfwidth" | undefined

  /** Convert half-width katakana to full-width katakana. */
  katakana?: "preserve" | "fullwidth" | undefined

  /** Convert characters with counterparts in the other kana script. */
  kanaScript?: "preserve" | "hiragana" | "katakana" | undefined

  /** Compose kana with a following combining voicing mark when possible. */
  kanaMarks?: "preserve" | "compose" | undefined

  /** Convert hyphen variants everywhere or only between ASCII or full-width digits. */
  hyphens?: "preserve" | "ascii" | "between-digits" | undefined

  /** Convert ＠, ．, ＿, and ＋ to ASCII. */
  punctuation?: "preserve" | "ascii" | undefined
}

export type NormalizeJaInputResult = {
  value: string
  /** Options that changed the value, ordered by their first change. */
  changes: (keyof NormalizeJaInputOptions)[]
}

/** Read-only option overrides for common form fields and v1 normalization. */
export const jaInputPresets = Object.freeze({
  phone: Object.freeze({ hyphens: "between-digits", collapseSpaces: true }),
  furigana: Object.freeze({ katakana: "fullwidth", hyphens: "preserve", collapseSpaces: true }),
  email: Object.freeze({
    punctuation: "ascii",
    hyphens: "preserve",
    spaces: "preserve",
    collapseSpaces: false,
  }),
  multilineAddress: Object.freeze({ collapseSpaces: "horizontal", hyphens: "preserve" }),
  legacy: Object.freeze({ hyphens: "ascii", collapseSpaces: true }),
} satisfies Record<string, Readonly<NormalizeJaInputOptions>>)

const FULLWIDTH_ASCII_OFFSET = 0xfee0
const HALFWIDTH_KATAKANA = /[ｦ-ﾝ][ﾞﾟ]?/g
const KANA_SCRIPT_OFFSET = 0x60
const KANA_WITH_COMBINING_MARK = /[ぁ-ゖゝゞァ-ヺヽヾ][\u3099\u309a]/g
const HYPHEN_LIKE_CHARS = /[ー－―‐‑‒–—−﹣ｰ]/g
const DIGIT = /[0-9０-９]/

function composeKanaMarks(value: string): string {
  return value.replace(KANA_WITH_COMBINING_MARK, pair => {
    const composed = pair.normalize("NFC")
    return composed.length === 1 ? composed : pair
  })
}

/**
 * Normalize common Japanese form input variations.
 *
 * @example
 * ```ts
 * normalizeJaInput("　ＴＥＬ：０９０ー１２３４ー５６７８　")
 * // => "TEL：090-1234-5678"
 * ```
 */
export function normalizeJaInput(
  input: string,
  options: NormalizeJaInputOptions = {},
): string {
  return normalize(input, options)
}

/** Normalize input and report which options changed it. */
export function normalizeJaInputWithChanges(
  input: string,
  options: NormalizeJaInputOptions = {},
): NormalizeJaInputResult {
  const changes: NormalizeJaInputResult["changes"] = []
  const value = normalize(input, options, changes)
  return { value, changes }
}

function normalize(
  input: string,
  options: NormalizeJaInputOptions,
  changes?: NormalizeJaInputResult["changes"],
): string {
  const {
    spaces = "halfwidth",
    digits = "halfwidth",
    alphabets = "halfwidth",
    katakana = "preserve",
    kanaMarks = "preserve",
    kanaScript = "preserve",
    hyphens = "between-digits",
    punctuation = "preserve",
    lineEndings = "preserve",
    trimLines = false,
    collapseSpaces = "horizontal",
    trim = true,
  } = { ...options }
  let value = input

  function apply(option: keyof NormalizeJaInputOptions, nextValue: string) {
    if (changes && value !== nextValue && !changes.includes(option)) {
      changes.push(option)
    }
    value = nextValue
  }

  if (spaces === "ascii") {
    apply("spaces", value.replace(/[\u3000\u00a0\u202f]/g, " "))
  } else if (spaces === "halfwidth") {
    apply("spaces", value.replace(/\u3000/g, " "))
  }

  if (digits === "halfwidth") {
    apply("digits", value.replace(/[０-９]/g, char =>
      String.fromCharCode(char.charCodeAt(0) - FULLWIDTH_ASCII_OFFSET),
    ))
  }

  if (alphabets === "halfwidth") {
    apply("alphabets", value.replace(/[Ａ-Ｚａ-ｚ]/g, char =>
      String.fromCharCode(char.charCodeAt(0) - FULLWIDTH_ASCII_OFFSET),
    ))
  }

  if (katakana === "fullwidth") {
    apply("katakana", value.replace(HALFWIDTH_KATAKANA, kana => {
      const normalized = kana.normalize("NFKC")
      // Preserve the original mark if it cannot combine into a single kana.
      return normalized.length === 1 ? normalized : kana[0].normalize("NFKC") + kana[1]
    }))
  }

  const composeMarks = kanaMarks === "compose"
  if (composeMarks) {
    apply("kanaMarks", composeKanaMarks(value))
  }

  if (kanaScript === "katakana") {
    apply("kanaScript", value.replace(/[ぁ-ゖゝゞ]/g, kana =>
      String.fromCharCode(kana.charCodeAt(0) + KANA_SCRIPT_OFFSET),
    ))
  } else if (kanaScript === "hiragana") {
    apply("kanaScript", value.replace(/[ァ-ヶヽヾ]/g, kana =>
      String.fromCharCode(kana.charCodeAt(0) - KANA_SCRIPT_OFFSET),
    ))
  }

  if (composeMarks && kanaScript !== "preserve") {
    // Converting the base character can make an unmatched mark composable.
    apply("kanaMarks", composeKanaMarks(value))
  }

  if (hyphens === "ascii") {
    apply("hyphens", value.replace(HYPHEN_LIKE_CHARS, "-"))
  } else if (hyphens === "between-digits") {
    apply("hyphens", value.replace(HYPHEN_LIKE_CHARS, (char, index: number, input: string) =>
      DIGIT.test(input.charAt(index - 1)) && DIGIT.test(input.charAt(index + 1))
        ? "-"
        : char,
    ))
  }

  if (punctuation === "ascii") {
    apply("punctuation", value.replace(/[＠．＿＋]/g, char =>
      String.fromCharCode(char.charCodeAt(0) - FULLWIDTH_ASCII_OFFSET),
    ))
  }

  if (lineEndings === "lf") {
    apply("lineEndings", value.replace(/\r\n?/g, "\n"))
  }

  if (trimLines) {
    apply("trimLines", value.replace(/[ \t]+/g, (spaces, index: number, input: string) => {
      const before = input.charAt(index - 1)
      const after = input.charAt(index + spaces.length)
      const touchesLineBoundary = !before || !after || /[\r\n]/.test(before + after)
      return touchesLineBoundary ? "" : spaces
    }))
  }

  if (collapseSpaces) {
    const whitespace = collapseSpaces === "horizontal" ? /[ \t]+/g : /[ \t\r\n]+/g
    apply("collapseSpaces", value.replace(whitespace, " "))
  }

  if (trim) {
    apply("trim", value.trim())
  }

  return value
}
