const open = () => chrome.runtime.openOptionsPage();
chrome.action.onClicked.addListener(open);
chrome.runtime.onInstalled.addListener(d => { if (d.reason === "install") open(); });
chrome.runtime.onMessage.addListener(m => { if (m === "options") open(); });
