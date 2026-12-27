/* Loads before everything else. No right-click menu and no shortcuts for the console. That only keeps curious people out, the real protection is on the server */
addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); });
addEventListener('keydown', e => { const c = e.code; if (c === 'F12' || (e.ctrlKey || e.metaKey) && (c === 'KeyU' || (e.shiftKey || e.altKey) && ['KeyI', 'KeyJ', 'KeyC', 'KeyK'].includes(c))) e.preventDefault(); }, true);
