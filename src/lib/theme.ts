export const themeStorageKey = "regio-pool-torneos-theme";

export const themeBoot = `(function(){try{var k=${JSON.stringify(themeStorageKey)};var s=localStorage.getItem(k);var d=window.matchMedia("(prefers-color-scheme: dark)").matches;var t=s==="light"||s==="dark"?s:(d?"dark":"light");var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;}catch(e){}})();`;
