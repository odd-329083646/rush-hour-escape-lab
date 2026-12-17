import { afterEach, describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { applyDocumentLang, getLang, setLang, translate, useI18n } from "./i18n";

afterEach(() => {
  setLang("en");
  localStorage.clear();
});

describe("language switching", () => {
  it("defaults to Hebrew when no language preference is saved", () => {
    localStorage.clear();
    expect(getLang()).toBe("he");
    applyDocumentLang();
    expect(document.documentElement.lang).toBe("he");
    expect(document.documentElement.dir).toBe("rtl");
    const { result } = renderHook(() => useI18n());
    expect(result.current.lang).toBe("he");
    expect(result.current.dir).toBe("ltr");
  });

  it("translates the next-pack action and its cost", () => {
    expect(translate("he", "unlockNextPack", { cost: 100 })).toBe(
      "פתח חבילה נוספת · 100 מטבעות",
    );
    expect(translate("en", "unlockNextPack", { cost: 100 })).toBe(
      "Unlock another pack · 100 coins",
    );
  });

  it("selects and persists Hebrew with matching document direction", () => {
    setLang("he");
    expect(getLang()).toBe("he");
    expect(document.documentElement.lang).toBe("he");
    expect(document.documentElement.dir).toBe("rtl");
    expect(translate(getLang(), "startSolving")).toBe("התחל פתירה");
    const { result } = renderHook(() => useI18n());
    expect(result.current.lang).toBe("he");
    expect(result.current.dir).toBe("ltr");
  });

  it("restores persisted Hebrew with RTL document direction on reload", () => {
    localStorage.setItem("rush_hour_lang", "he");
    document.documentElement.dir = "rtl";
    applyDocumentLang();
    expect(document.documentElement.lang).toBe("he");
    expect(document.documentElement.dir).toBe("rtl");
  });

  it("persists English and applies LTR document direction", () => {
    setLang("en");
    expect(getLang()).toBe("en");
    expect(localStorage.getItem("rush_hour_lang")).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");
  });
});
