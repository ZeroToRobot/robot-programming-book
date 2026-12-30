// Turns the book title in the top bar into a link to the home page.
(function () {
  var title = document.querySelector('.menu-title');
  if (!title) return;

  var link = document.createElement('a');
  link.className = 'home-link';
  link.href = path_to_root || './';
  link.title = 'Go to the home page';
  link.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg>';

  var text = document.createElement('span');
  text.textContent = title.textContent;
  link.appendChild(text);

  title.textContent = '';
  title.appendChild(link);
})();
