// Keeps a window of the app on its own page. Its preload hands the page access to the settings
// and the integrations, so no other page may ever load in it, and no window may open from it.
// The addresses it does want to open go to the browser, web and mail links only: a window must
// not be able to make the system open a local file or another program's URL scheme.

function isWebLink(url) {
  try { return ['https:', 'mailto:'].includes(new URL(String(url)).protocol); } catch { return false; }
}

/** openExternal(url): opens it in the browser */
function guardWindow(win, openExternal) {
  const wc = win.webContents;
  // Pages the app loads itself (loadFile, reload) do not raise will-navigate
  wc.on('will-navigate', (event) => event.preventDefault());
  wc.setWindowOpenHandler(({ url }) => {
    if (isWebLink(url)) openExternal(url);
    return { action: 'deny' };
  });
}

module.exports = { isWebLink, guardWindow };
