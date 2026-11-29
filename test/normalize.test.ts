import { describe, expect, it } from "vitest"
import { jaInputPresets, normalizeJaInput, normalizeJaInputWithChanges } from "../src/index"

describe("normalizeJaInput", () => {
  it("trims and normalizes full-width spaces", () => {
    expect(normalizeJaInput("　山田　太郎　")).toBe("山田 太郎")
  })

  it("collapses spaces and tabs while preserving interior line endings by default", () => {
    expect(normalizeJaInput("\r\n山田   \t太郎\r\n\r\n芝公園\r受付\n")).toBe(
      "山田 太郎\r\n\r\n芝公園\r受付",
    )
  })

  it("converts full-width digits to half-width digits", () => {
    expect(normalizeJaInput("１２３４５６７８９０")).toBe("1234567890")
  })

  it("converts full-width alphabets to half-width alphabets", () => {
    expect(normalizeJaInput("ＡＢＣｘｙｚ")).toBe("ABCxyz")
  })

  it("normalizes hyphen variants between digits by default", () => {
    expect(normalizeJaInput("コーヒー ０９０ー１２３４−５６７８ A－B")).toBe(
      "コーヒー 090-1234-5678 A－B",
    )
  })

  it("can normalize hyphen variants everywhere", () => {
    expect(normalizeJaInput("A－B―C‐D‑E‒F–G—H﹣IｰJ", { hyphens: "ascii" })).toBe(
      "A-B-C-D-E-F-G-H-I-J",
    )
  })

  it("normalizes common Japanese form input", () => {
    expect(normalizeJaInput("　ＴＥＬ：０９０ー１２３４ー５６７８　")).toBe(
      "TEL：090-1234-5678",
    )
  })

  it("can preserve spaces", () => {
    expect(normalizeJaInput("　山田　太郎　", { spaces: "preserve" })).toBe(
      "山田　太郎",
    )
  })

  it("preserves no-break spaces in the existing space modes", () => {
    const input = "山田\u3000\u00a0\u202f太郎"
    expect(normalizeJaInput(input)).toBe("山田 \u00a0\u202f太郎")
    expect(normalizeJaInput(input, { spaces: "halfwidth" })).toBe("山田 \u00a0\u202f太郎")
    expect(normalizeJaInput(input, { spaces: "preserve" })).toBe(input)
  })

  it("converts only the supported spaces before optional collapsing", () => {
    const input = "山田\u3000\u00a0\u202f太郎\u2007様"
    expect(normalizeJaInput(input, { spaces: "ascii" })).toBe("山田 太郎\u2007様")
    expect(normalizeJaInput(input, { spaces: "ascii", collapseSpaces: false })).toBe(
      "山田   太郎\u2007様",
    )
  })

  it("trims after the space conversion unless disabled", () => {
    const input = "\u00a0山田\u202f太郎\u3000"
    expect(normalizeJaInput(input, { spaces: "ascii" })).toBe("山田 太郎")
    expect(normalizeJaInput(input, { spaces: "ascii", trim: false })).toBe(" 山田 太郎 ")
    expect(normalizeJaInput(input, { spaces: "preserve" })).toBe("山田\u202f太郎")
  })

  it("can preserve digits", () => {
    expect(normalizeJaInput("１２３", { digits: "preserve" })).toBe("１２３")
  })

  it("can preserve alphabets", () => {
    expect(normalizeJaInput("ＡＢＣ", { alphabets: "preserve" })).toBe("ＡＢＣ")
  })

  it("can preserve hyphens", () => {
    expect(normalizeJaInput("090ー1234", { hyphens: "preserve" })).toBe(
      "090ー1234",
    )
  })

  it("can normalize hyphen variants only between digits", () => {
    const options = { hyphens: "between-digits" } as const
    expect(normalizeJaInput("コーヒー", options)).toBe("コーヒー")
    expect(normalizeJaInput("０９０ー１２３４−５６７８", options)).toBe("090-1234-5678")
    expect(normalizeJaInput("コーヒー ０９０ー１２３４", options)).toBe("コーヒー 090-1234")
    expect(normalizeJaInput("ーA－1ー Bー1 1ーA 1ーー2 1ー", options)).toBe(
      "ーA－1ー Bー1 1ーA 1ーー2 1ー",
    )
    expect(normalizeJaInput("０ー9−２ｰ３", { ...options, digits: "preserve" })).toBe("０-9-２-３")
  })

  it("can disable trim", () => {
    expect(normalizeJaInput(" 山田 ", { trim: false })).toBe(" 山田 ")
  })

  it("preserves punctuation by default or when explicitly requested", () => {
    expect(normalizeJaInput("＠．＿＋")).toBe("＠．＿＋")
    expect(normalizeJaInput("＠．＿＋", { punctuation: "preserve" })).toBe("＠．＿＋")
  })

  it("converts only the supported punctuation when requested", () => {
    const options = { punctuation: "ascii" } as const
    expect(normalizeJaInput("＠．＿＋：／。", options)).toBe("@._+：／。")
    expect(normalizeJaInput("　ｔｅｓｔ＋１＠ｅｘａｍｐｌｅ．ｊｐ　", options)).toBe(
      "test+1@example.jp",
    )
  })

  it("normalizes punctuation independently of hyphens", () => {
    expect(normalizeJaInput("Ａ＿Ｂ－１", { punctuation: "ascii", hyphens: "preserve" })).toBe(
      "A_B－1",
    )
    expect(normalizeJaInput("０９０ー１２３４＠コーヒー", {
      punctuation: "ascii",
      hyphens: "between-digits",
    })).toBe("090-1234@コーヒー")
  })

  it("preserves half-width katakana by default or when explicitly requested", () => {
    expect(normalizeJaInput("ﾔﾏﾀﾞ")).toBe("ﾔﾏﾀﾞ")
    expect(normalizeJaInput("ｽｰﾊﾟｰ", { katakana: "preserve" })).toBe("ｽｰﾊﾟｰ")
    expect(normalizeJaInput("ｽｰﾊﾟｰ", { katakana: "preserve", hyphens: "preserve" })).toBe(
      "ｽｰﾊﾟｰ",
    )
  })

  it("converts half-width katakana and composes valid voicing marks", () => {
    const options = { katakana: "fullwidth" } as const
    expect(normalizeJaInput("ﾔﾏﾀﾞ ﾊﾟﾝ ｶﾀカナ ｳﾞ", options)).toBe("ヤマダ パン カタカナ ヴ")
    expect(normalizeJaInput("｢ｶﾅ･ﾊﾟﾝ｡｣､", options)).toBe("｢カナ･パン｡｣､")
  })

  it("preserves standalone or uncombinable half-width voicing marks", () => {
    const options = { katakana: "fullwidth" } as const
    expect(normalizeJaInput("ﾞﾟ ｱﾞ ｶﾟ カﾞ ﾊﾟﾞ", options)).toBe("ﾞﾟ アﾞ カﾟ カﾞ パﾞ")
  })

  it("applies each hyphen policy after converting half-width katakana", () => {
    const options = { katakana: "fullwidth" } as const
    const input = "ｽｰﾊﾟｰ ０９０ｰ１２３４"
    expect(normalizeJaInput(input, { ...options, hyphens: "ascii" })).toBe("ス-パ- 090-1234")
    expect(normalizeJaInput(input, { ...options, hyphens: "preserve" })).toBe(
      "スーパー 090ー1234",
    )
    expect(normalizeJaInput(input, { ...options, hyphens: "between-digits" })).toBe(
      "スーパー 090-1234",
    )
  })

  it("preserves the kana script by default and when explicitly requested", () => {
    const input = "やまだ　タロウ　ﾊﾅｺ"
    const expected = "やまだ タロウ ﾊﾅｺ"
    expect(normalizeJaInput(input)).toBe(expected)
    expect(normalizeJaInput(input, { kanaScript: "preserve" })).toBe(expected)
    expect(normalizeJaInput(input, jaInputPresets.furigana)).toBe("やまだ タロウ ハナコ")
  })

  it("converts hiragana and katakana with matching characters in both directions", () => {
    const hiragana = "ぁゖ がっこう ぱん ゔ ゝゞ"
    const katakana = "ァヶ ガッコウ パン ヴ ヽヾ"
    expect(normalizeJaInput(hiragana, { kanaScript: "katakana" })).toBe(katakana)
    expect(normalizeJaInput(katakana, { kanaScript: "hiragana" })).toBe(hiragana)
  })

  it("preserves unmatched characters and converts only the base of decomposed kana", () => {
    const unchanged = "ヷヸヹヺ ゟヿ 漢字・ ﾊﾟ"
    expect(normalizeJaInput(`カ\u3099ハ\u309a ${unchanged}`, { kanaScript: "hiragana" })).toBe(
      `か\u3099は\u309a ${unchanged}`,
    )
    expect(normalizeJaInput(`か\u3099は\u309a ${unchanged}`, { kanaScript: "katakana" })).toBe(
      `カ\u3099ハ\u309a ${unchanged}`,
    )
  })

  it("applies kana script conversion after width conversion and before hyphen handling", () => {
    expect(normalizeJaInput("やまだ　ﾀﾛｳ", {
      ...jaInputPresets.furigana,
      kanaScript: "katakana",
    })).toBe("ヤマダ タロウ")

    const input = "ｽｰﾊﾟｰ ０９０ｰ１２３４"
    const options = { katakana: "fullwidth", kanaScript: "hiragana" } as const
    expect(normalizeJaInput(input, { ...options, hyphens: "ascii" })).toBe("す-ぱ- 090-1234")
    expect(normalizeJaInput(input, { ...options, hyphens: "preserve" })).toBe("すーぱー 090ー1234")
    expect(normalizeJaInput(input, { ...options, hyphens: "between-digits" })).toBe(
      "すーぱー 090-1234",
    )
  })

  it("preserves combining kana marks by default and when explicitly requested", () => {
    const input = "か\u3099く"
    expect(normalizeJaInput(input)).toBe(input)
    expect(normalizeJaInput(input, { kanaMarks: "preserve" })).toBe(input)
    expect(normalizeJaInput(input, jaInputPresets.furigana)).toBe(input)
  })

  it("composes matching voiced and semi-voiced kana", () => {
    expect(normalizeJaInput("か\u3099く ハ\u309aン ゝ\u3099 ヽ\u3099", {
      kanaMarks: "compose",
    })).toBe("がく パン ゞ ヾ")
    expect(normalizeJaInput("ハ\u3099\u309a", { kanaMarks: "compose" })).toBe("バ\u309a")
  })

  it("preserves marks without a matching kana pair and leaves unrelated characters alone", () => {
    const input = "\u3099\u309a あ\u3099 カ\u309a か゛は゜ ﾊﾟ ｶ\u3099 e\u0301"
    expect(normalizeJaInput(input, { kanaMarks: "compose" })).toBe(input)
  })

  it("composes combining marks after optional half-width conversion", () => {
    expect(normalizeJaInput("ﾊ\u309aﾝ ﾀﾞ ﾎﾟ", {
      ...jaInputPresets.furigana,
      kanaMarks: "compose",
    })).toBe("パン ダ ポ")
  })

  it("composes before script conversion so equivalent representations stay equal", () => {
    const options = { kanaMarks: "compose", kanaScript: "katakana" } as const
    expect(normalizeJaInput("が か\u3099", options)).toBe("ガ ガ")
    expect(normalizeJaInput("ヷ ワ\u3099 パ ハ\u309a", {
      kanaMarks: "compose",
      kanaScript: "hiragana",
    })).toBe("ヷ ヷ ぱ ぱ")
  })

  it("composes newly matching pairs after script conversion and stays stable on repeat", () => {
    const options = {
      ...jaInputPresets.furigana,
      kanaMarks: "compose",
      kanaScript: "katakana",
    } as const
    const normalized = normalizeJaInput("わ\u3099 ｽｰﾊ\u309aｰ あ\u3099", options)
    expect(normalized).toBe("ヷ スーパー ア\u3099")
    expect(normalizeJaInput(normalized, options)).toBe(normalized)
  })

  it("normalizes mixed line endings while keeping empty lines and other separators", () => {
    const input = "山田\r\n\r\n太郎\r港区\n東京都\u2028芝公園\u2029日本"
    expect(normalizeJaInput(input, { lineEndings: "lf", collapseSpaces: false })).toBe(
      "山田\n\n太郎\n港区\n東京都\u2028芝公園\u2029日本",
    )
  })

  it("uses the existing whitespace settings after normalizing line endings", () => {
    const input = "\r\n山田\r\n\r太郎\r"
    expect(normalizeJaInput(input, { lineEndings: "lf", collapseSpaces: true })).toBe("山田 太郎")
    expect(normalizeJaInput(input, { lineEndings: "lf" })).toBe("山田\n\n太郎")
    expect(normalizeJaInput(input, {
      lineEndings: "lf",
      collapseSpaces: "horizontal",
      trim: false,
    })).toBe("\n山田\n\n太郎\n")
  })

  it("preserves line padding by default and when line trimming is disabled", () => {
    const input = "先頭  \r\n  途中  \n  末尾"
    const expected = "先頭 \r\n 途中 \n 末尾"
    expect(normalizeJaInput(input, jaInputPresets.multilineAddress)).toBe(expected)
    expect(normalizeJaInput(input, {
      ...jaInputPresets.multilineAddress,
      trimLines: false,
    })).toBe(expected)
  })

  it("trims spaces and tabs at CRLF, CR, and LF boundaries and preserves blank lines", () => {
    const input = "\r\n\t東京都  港区 \r\n \t\r\n 芝公園\t１丁目\t\r １０１号室 \n 受付 \t\n"
    expect(normalizeJaInput(input, { trimLines: true, collapseSpaces: false, trim: false })).toBe(
      "\r\n東京都  港区\r\n\r\n芝公園\t1丁目\r101号室\n受付\n",
    )
    expect(normalizeJaInput(input, { ...jaInputPresets.multilineAddress, trimLines: true })).toBe(
      "東京都 港区\r\n\r\n芝公園 1丁目\r101号室\n受付",
    )
  })

  it("uses space conversion before trimming and preserves other spaces and separators", () => {
    const input = "先頭\n\u00a0 港区 \u202f\u3000\n\u2007芝公園\u2007\n甲 \u2028 乙 \u2029 丙"
    const options = { trimLines: true, collapseSpaces: false } as const
    expect(normalizeJaInput(input, { ...options, spaces: "preserve" })).toBe(input)
    expect(normalizeJaInput(input, { ...options, spaces: "ascii" })).toBe(
      "先頭\n港区\n\u2007芝公園\u2007\n甲 \u2028 乙 \u2029 丙",
    )
  })

  it("normalizes mixed line endings before trimming and applies whitespace collapsing after", () => {
    const input = " 港区 \r \t\n 芝公園 "
    const options = { ...jaInputPresets.multilineAddress, trimLines: true } as const
    expect(normalizeJaInput(input, options)).toBe("港区\r\n芝公園")
    expect(normalizeJaInput(input, { ...options, lineEndings: "lf" })).toBe("港区\n\n芝公園")
    expect(normalizeJaInput("\r\n 港区 \r\n 芝公園 \n", {
      trimLines: true,
      collapseSpaces: true,
      trim: false,
    })).toBe(" 港区 芝公園 ")
  })

  it("can disable space collapsing", () => {
    expect(normalizeJaInput("山田   太郎", { collapseSpaces: false })).toBe(
      "山田   太郎",
    )
  })

  it("can collapse horizontal whitespace while preserving line breaks", () => {
    expect(normalizeJaInput("\n山田　 \t太郎\r\n東京都  港区\n", {
      collapseSpaces: "horizontal",
      trim: false,
    })).toBe("\n山田 太郎\r\n東京都 港区\n")
    expect(normalizeJaInput("\n山田\n太郎\n", { collapseSpaces: "horizontal" })).toBe("山田\n太郎")
  })

  it("uses defaults for undefined options and honors explicit overrides", () => {
    const input = "　Ａ　 \tコーヒー ０９０ー１２３４\n終了　"
    const defaults = {
      spaces: undefined,
      digits: undefined,
      alphabets: undefined,
      hyphens: undefined,
      collapseSpaces: undefined,
      trim: undefined,
    }
    expect(normalizeJaInput(input, defaults)).toBe("A コーヒー 090-1234\n終了")
    expect(normalizeJaInput(input, { ...defaults, digits: "preserve", trim: false })).toBe(
      " A コーヒー ０９０-１２３４\n終了 ",
    )
    expect(normalizeJaInputWithChanges(input, defaults)).toEqual(
      normalizeJaInputWithChanges(input),
    )
  })
})

describe("normalizeJaInputWithChanges", () => {
  it("omits enabled options that leave the input unchanged", () => {
    expect(normalizeJaInputWithChanges("山田 太郎", {
      collapseSpaces: true,
      kanaMarks: "compose",
    })).toEqual({ value: "山田 太郎", changes: [] })
    expect(normalizeJaInputWithChanges("")).toEqual({ value: "", changes: [] })
  })

  it("reports only the phone preset options that changed the input", () => {
    expect(normalizeJaInputWithChanges("　０９０ー１２３４　", jaInputPresets.phone)).toEqual({
      value: "090-1234",
      changes: ["spaces", "digits", "hyphens", "trim"],
    })
  })

  it("reports all applied changes in order and matches normalizeJaInput", () => {
    const input = "\r\n  ａｂ０９０ー１２３４＠　ﾊﾟﾝ か\u3099  やまだ \r  ｶﾞ \n"
    const options = {
      ...jaInputPresets.multilineAddress,
      spaces: "ascii",
      katakana: "fullwidth",
      kanaMarks: "compose",
      kanaScript: "katakana",
      hyphens: "between-digits",
      punctuation: "ascii",
      lineEndings: "lf",
      trimLines: true,
    } as const
    const result = normalizeJaInputWithChanges(input, options)
    expect(result).toEqual({
      value: "ab090-1234@ パン ガ ヤマダ\nガ",
      changes: [
        "spaces", "digits", "alphabets", "katakana", "kanaMarks", "kanaScript",
        "hyphens", "punctuation", "lineEndings", "trimLines", "collapseSpaces", "trim",
      ],
    })
    expect(result.value).toBe(normalizeJaInput(input, options))
  })

  it("records kana marks once when both composition passes change the input", () => {
    const options = { kanaMarks: "compose", kanaScript: "katakana" } as const
    expect(normalizeJaInputWithChanges("か\u3099 わ\u3099", options)).toEqual({
      value: "ガ ヷ",
      changes: ["kanaMarks", "kanaScript"],
    })
  })

  it("records kana marks after the script if only the second pass changes the input", () => {
    const options = { kanaMarks: "compose", kanaScript: "katakana" } as const
    expect(normalizeJaInputWithChanges("わ\u3099", options)).toEqual({
      value: "ヷ",
      changes: ["kanaScript", "kanaMarks"],
    })
  })
})

describe("jaInputPresets", () => {
  it("normalizes phone separators between digits and preserves other long marks", () => {
    expect(normalizeJaInput("コーヒー\r\n０９０ー１２３４−５６７８", jaInputPresets.phone)).toBe(
      "コーヒー 090-1234-5678",
    )
  })

  it("normalizes furigana and keeps the long vowel marks", () => {
    expect(normalizeJaInput("ｽｰﾊﾟｰ\nﾔﾏﾀﾞ", jaInputPresets.furigana)).toBe("スーパー ヤマダ")
  })

  it("normalizes email punctuation and preserves interior whitespace and hyphens", () => {
    expect(normalizeJaInput("　ｔｅｓｔ＋１＠ｅｘａｍｐｌｅ．ｊｐ　", jaInputPresets.email)).toBe(
      "test+1@example.jp",
    )
    expect(normalizeJaInput("　Ａ－Ｂ　 \n＠ｅｘａｍｐｌｅ．ｊｐ　", jaInputPresets.email)).toBe(
      "A－B　 \n@example.jp",
    )
    expect(normalizeJaInput("\u202fＡ\u00a0\u202fＢ＠ｅｘａｍｐｌｅ．ｊｐ\u00a0", jaInputPresets.email)).toBe(
      "A\u00a0\u202fB@example.jp",
    )
  })

  it("normalizes multiline addresses and supports overriding individual options", () => {
    const input = "\n東京都　　港区\nメゾン青山　１０１\n"
    expect(normalizeJaInput(input, jaInputPresets.multilineAddress)).toBe(
      "東京都 港区\nメゾン青山 101",
    )
    expect(normalizeJaInput(input, { ...jaInputPresets.multilineAddress, trim: false })).toBe(
      "\n東京都 港区\nメゾン青山 101\n",
    )
    expect(normalizeJaInput(input)).toBe("東京都 港区\nメゾン青山 101")
  })

  it("restores the v1 hyphen and whitespace defaults with the legacy preset", () => {
    const input = "コーヒー\r\n\r\n０９０ー１２３４"
    expect(normalizeJaInputWithChanges(input, jaInputPresets.legacy)).toEqual({
      value: "コ-ヒ- 090-1234",
      changes: ["digits", "hyphens", "collapseSpaces"],
    })
  })

  it("can normalize pasted spaces without folding address line breaks", () => {
    const input = "東京都\u00a0港区\r\n芝公園\u202f\u3000１丁目"
    expect(normalizeJaInput(input, {
      ...jaInputPresets.multilineAddress,
      spaces: "ascii",
    })).toBe("東京都 港区\r\n芝公園 1丁目")
  })

  it("preserves address line endings unless LF conversion is requested", () => {
    const input = "東京都　港区\r\n\r\n芝公園　１丁目\r１０１号室\n受付"
    const preserved = "東京都 港区\r\n\r\n芝公園 1丁目\r101号室\n受付"
    expect(normalizeJaInput(input, jaInputPresets.multilineAddress)).toBe(preserved)
    expect(normalizeJaInput(input, {
      ...jaInputPresets.multilineAddress,
      lineEndings: "preserve",
    })).toBe(preserved)
    expect(normalizeJaInput(input, {
      ...jaInputPresets.multilineAddress,
      lineEndings: "lf",
    })).toBe("東京都 港区\n\n芝公園 1丁目\n101号室\n受付")
  })

  it("freezes the preset registry and every option object", () => {
    expect(Object.isFrozen(jaInputPresets)).toBe(true)
    for (const options of Object.values(jaInputPresets)) {
      expect(Object.isFrozen(options)).toBe(true)
    }
  })
})
