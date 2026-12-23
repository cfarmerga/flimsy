import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "./page";

// Reads the session on the server; the acceptance tests cover it.
vi.mock("./home-content", () => ({ HomeContent: () => null }));

describe("Home", () => {
  it("shows the app name", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1, name: "Flimsy" })).toBeDefined();
  });
});
