// A click on the toolbar button opens the panel and gives the extension access to this one tab, until it moves to another site.
chrome.action.onClicked.addListener(tab => chrome.sidePanel.open({tabId: tab.id}));
