(function () {
  try {
    var saved = localStorage.getItem('luminous-theme');
    var root = document.documentElement;
    if (saved === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  } catch (e) {
    // ignore storage access errors
  }
})();
