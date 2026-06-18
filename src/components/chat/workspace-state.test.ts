import { describe, expect, it } from "vitest";

import { getInitialWorkspacePanelTab } from "./workspace-state";

describe("getInitialWorkspacePanelTab", () => {
  it("opens settings for signed-out users and knowledge for signed-in users", () => {
    expect(getInitialWorkspacePanelTab(false)).toBe("settings");
    expect(getInitialWorkspacePanelTab(true)).toBe("knowledge");
  });
});
