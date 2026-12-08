/**
 * Firefox has no sidePanel API. The panel page is the same file;
 * only the manifest key differs (sidebar_action instead of side_panel).
 * @param {object} chromium Manifest V3 object used for Chrome and Edge.
 */
export function firefoxManifest(chromium) {
  if (!chromium || typeof chromium !== "object") throw new Error("missing manifest");
  if (!chromium.side_panel || typeof chromium.side_panel.default_path !== "string") {
    throw new Error("chromium manifest has no side_panel.default_path");
  }
  const worker = chromium.background && chromium.background.service_worker;
  if (typeof worker !== "string") throw new Error("chromium manifest has no background.service_worker");
  const copy = structuredClone(chromium);
  delete copy.side_panel;
  // Firefox has no sandboxed extension pages; the panel saves the full report as a file there instead.
  delete copy.sandbox;
  // Firefox 161 refuses background.service_worker ("currently disabled. Add background.scripts.").
  copy.background = { scripts: [worker], type: "module" };
  // Declares that the extension collects nothing. Firefox ignores a missing id for a temporary add-on;
  // a gecko id is only required to sign and list the add-on, which this repository does not do.
  copy.browser_specific_settings = {
    gecko: { data_collection_permissions: { required: ["none"] } },
  };
  copy.permissions = Array.isArray(copy.permissions) ? copy.permissions.filter((p) => p !== "sidePanel") : [];
  const title = copy.action && typeof copy.action.default_title === "string" ? copy.action.default_title : "Check this channel";
  copy.sidebar_action = {
    default_panel: chromium.side_panel.default_path,
    default_title: title,
    default_icon: "icon-48.png",
  };
  return copy;
}
