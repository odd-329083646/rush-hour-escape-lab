import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Tutorial } from "./tutorial";
import { getCoins } from "@/engine/rewards";
import { getLang, setLang } from "@/lib/i18n";
import { StrictMode } from "react";
import { storageService } from "@/services/storageService";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

afterEach(() => {
  cleanup();
  storageService.resetCache();
  localStorage.clear();
  setLang("en");
  storageService.flush();
});

function chooseEnglish() {
  render(<Tutorial />);
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
}
function move(id: string, direction: string, steps: number) {
  fireEvent.keyDown(window, { key: id.toLowerCase(), code: `Key${id}` });
  fireEvent.keyDown(window, { key: String(steps) });
  fireEvent.keyDown(window, { key: `Arrow${direction}` });
  fireEvent.keyDown(window, { key: "Enter" });
}

it("keeps first-visit language setup open when effects are replayed", () => {
  render(
    <StrictMode>
      <Tutorial />
    </StrictMode>,
  );
  expect(screen.getByRole("button", { name: "English" })).toBeInTheDocument();
  expect(storageService.getItem("has_seen_tutorial")).toBe("1");
});

it("persists Hebrew globally before the first lesson", () => {
  render(<Tutorial />);
  fireEvent.click(screen.getByRole("button", { name: "עברית" }));
  expect(getLang()).toBe("he");
  expect(storageService.getItem("rush_hour_lang")).toBe("he");
  expect(document.documentElement.dir).toBe("ltr");
});

it("skips language setup for returning visitors and retains their Hebrew preference", () => {
  localStorage.setItem("has_seen_tutorial", "1");
  setLang("he");
  render(<Tutorial />);
  expect(screen.queryByRole("button", { name: "English" })).toBeNull();
  expect(screen.getByRole("button", { name: "הבנתי" })).toBeInTheDocument();
  expect(getLang()).toBe("he");
});

it("keeps the board closed until acknowledgment and returns to the previous lesson intro", () => {
  render(<Tutorial />);
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(document.querySelector(".board")).toBeNull();
  expect(screen.queryByRole("button", { name: "Previous Lesson" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  move("X", "Right", 4);
  expect(document.querySelector(".board")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Previous Lesson" }));
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  expect(document.querySelector<HTMLButtonElement>(".board .car")?.style.gridColumn).toBe(
    "1 / span 2",
  );
});

it("moves through keyboard selection, direction and Enter without moving on arrow alone", () => {
  chooseEnglish();
  const car = document.querySelector<HTMLButtonElement>(".board .car");
  fireEvent.keyDown(window, { key: "x", code: "KeyX" });
  fireEvent.keyDown(window, { key: "4" });
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(car?.style.gridColumn).toBe("1 / span 2");
  fireEvent.keyDown(window, { key: "Enter" });
  expect(screen.getByRole("button", { name: "I Understand" })).toBeInTheDocument();
  expect(document.querySelector(".board")).toBeNull();
});

it("preserves hidden obstacles and queues plans without moving until submission, awarding 50 coins once", () => {
  localStorage.setItem("rush_hour_coins", "0");
  chooseEnglish();
  move("X", "Right", 4);
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  move("O", "Down", 3);
  move("X", "Right", 4);
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  fireEvent.click(screen.getByRole("button", { name: "Start puzzle" }));
  move("X", "Right", 4);
  expect(screen.getByRole("alert")).toHaveTextContent("Blocked by another car");
  move("A", "Down", 2);
  move("X", "Right", 4);
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  expect(document.querySelector(".board")).toBeInTheDocument();
  expect(document.querySelector(".planned-moves-panel")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Start Solving" }));
  expect(document.querySelector(".board")).toBeNull();
  expect(document.querySelector(".planned-moves-panel")).toBeInTheDocument();
  move("O", "Down", 3);
  move("X", "Right", 4);
  expect(document.querySelector(".board")).toBeNull();
  expect(document.querySelectorAll(".lesson-plan li")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Execute" }));
  expect(document.querySelector(".board")).toBeNull();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(getCoins(storageService)).toBe(50);
  cleanup();
  render(<Tutorial />);
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  move("X", "Right", 4);
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  move("O", "Down", 3);
  move("X", "Right", 4);
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  fireEvent.click(screen.getByRole("button", { name: "Start puzzle" }));
  move("A", "Down", 2);
  move("X", "Right", 4);
  fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
  fireEvent.click(screen.getByRole("button", { name: "Start Solving" }));
  move("O", "Down", 3);
  move("X", "Right", 4);
  fireEvent.click(screen.getByRole("button", { name: "Execute" }));
  expect(getCoins(storageService)).toBe(50);
});
