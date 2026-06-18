import type { WorkspacePanelTab } from "./types";

export function getInitialWorkspacePanelTab(
  authenticated: boolean,
): WorkspacePanelTab {
  return authenticated ? "knowledge" : "settings";
}
