import { describe, expect, it } from "vitest";
import { makeTranslate } from "./index";
import zhTW from "./zh-TW.json";

describe("makeTranslate", () => {
  const t = makeTranslate({
    Generate: "生成",
    Video: "影片",
    "Choose your preferred look.": "選擇你喜歡的外觀。",
    "{0} credits": "{0} 點",
    "{0} of {1}": "第 {0} 個，共 {1} 個",
    "Generating {0}": "正在生成{0}",
    "{0} item{1}": "{0} 個項目",
    Skipped: "",
  });

  it("matches exact text and keeps surrounding whitespace", () => {
    expect(t("  Generate ")).toBe("  生成 ");
    expect(t("Choose your\n   preferred look.")).toBe("選擇你喜歡的外觀。");
  });

  it("fills patterns and translates captured words", () => {
    expect(t("12 credits")).toBe("12 點");
    expect(t("3 of 10")).toBe("第 3 個，共 10 個");
    expect(t("Generating Video")).toBe("正在生成影片");
    expect(t("1 item")).toBe("1 個項目");
    expect(t("3 items")).toBe("3 個項目");
  });

  it("leaves unknown, empty-valued and already-translated text alone", () => {
    expect(t("Something else")).toBeNull();
    expect(t("Skipped")).toBeNull();
    expect(t("生成")).toBeNull();
    expect(t("42")).toBeNull();
  });
});

describe("zh-TW.json", () => {
  it("only uses placeholders the key has, and drops only plural suffixes", () => {
    const holes = (s: string) => new Set(s.match(/\{\d\}/g) ?? []);
    for (const [k, v] of Object.entries(zhTW as Record<string, string>)) {
      if (!v) continue;
      const kh = holes(k);
      for (const h of holes(v)) expect(kh.has(h), `${k} -> ${v}`).toBe(true);
      for (const h of kh) if (!v.includes(h)) expect(k.split(h)[0], `${k} drops ${h}`).toMatch(/[A-Za-z]$/);
    }
  });
});
