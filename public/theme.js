try {
  var saved = window.localStorage.getItem('coininsights:theme:v1')
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.dataset.theme = saved
  }
} catch (_) {
  // Ignore storage access errors in restricted contexts.
}
