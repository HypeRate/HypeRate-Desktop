// The overlay window is the widget plus a transparent margin (GLOW_PAD in the overlay, so a
// glow is never cut off). `pad` is how far that margin may hang over the screen's edge: the
// widget itself can then sit flush against the edge, and never goes past it.
const OVERLAY_PAD = 48;

function fitOverlay(area, x, y, width, height, pad = 0) {
  const w = Math.round(Math.min(area.width + 2 * pad, Math.max(40, Number(width) || 300)));
  const h = Math.round(Math.min(area.height + 2 * pad, 500, Math.max(20, Number(height) || 160)));
  return {
    x: Math.round(Math.max(area.x - pad, Math.min(x, area.x + area.width - w + pad))),
    y: Math.round(Math.max(area.y - pad, Math.min(y, area.y + area.height - h + pad))),
    width: w, height: h,
  };
}

function restoreOverlayPlacement(screen, store, width, height) {
  const primary = screen.getPrimaryDisplay();
  const legacy = Number.isFinite(store.overlayX) && Number.isFinite(store.overlayY);
  if (!Number.isInteger(store.overlayDisplayId) && legacy) {
    const { overlayX: x, overlayY: y } = store;
    const display = screen.getDisplayMatching({ x, y, width, height });
    return { display, x, y };
  }

  const preferred = screen.getAllDisplays().find(display => display.id === store.overlayDisplayId);
  const display = preferred || primary;
  const { workArea: area } = display;
  return {
    display,
    x: area.x + (preferred && Number.isFinite(store.overlayOffsetX) ? store.overlayOffsetX : area.width - width),
    y: area.y + (preferred && Number.isFinite(store.overlayOffsetY) ? store.overlayOffsetY : 20),
  };
}

function overlayPlacementPreferences(display, x, y) {
  return {
    overlayDisplayId: display.id,
    overlayOffsetX: Math.round(x - display.workArea.x),
    overlayOffsetY: Math.round(y - display.workArea.y),
    overlayX: Math.round(x),
    overlayY: Math.round(y),
  };
}

// Where the window's top left goes when its size changes. A widget kept at the right (or bottom)
// of the screen keeps that edge where it is. A game card is the exception sideways: its heart is
// at the left end, so the card grows to the right and the heart stays where the user put it.
// Only at the edge of the screen fitOverlay pushes it back in, and it comes back when it closes.
function resizedOrigin(current, anchor, width, height, keepLeft = false) {
  return {
    x: current.x + (anchor.right && !keepLeft ? current.width - width : 0),
    y: current.y + (anchor.bottom ? current.height - height : 0),
  };
}

module.exports = { resizedOrigin, fitOverlay, restoreOverlayPlacement, overlayPlacementPreferences, OVERLAY_PAD };
