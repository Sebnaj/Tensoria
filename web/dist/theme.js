// Appearance is local to this browser, independent of worksheets and their math state.
(() => {
 const allowed = new Set(['green','cream','white']);
 let stored = 'green';
 try { const v=localStorage.getItem('tensoria-web-theme-v1'); if (allowed.has(v)) stored=v; } catch {}
 document.body.dataset.tensoriaTheme = stored;
 const selector=document.getElementById('workspaceTheme');
 if (!selector) return;
 selector.value=stored;
 selector.addEventListener('change',() => {
  const theme=selector.value; if (!allowed.has(theme)) return;
  document.body.dataset.tensoriaTheme=theme;
  try {localStorage.setItem('tensoria-web-theme-v1',theme);} catch {}
 });
})();
