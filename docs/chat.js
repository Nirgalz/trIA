export function displayMessage(feed, role, content) {
  const article = document.createElement('article');
  const author = document.createElement('strong');
  author.textContent = role === 'user' ? 'You' : 'Codex';
  const text = document.createElement('p');
  text.textContent = content;
  article.append(author, text);
  feed.append(article);
  feed.scrollTop = feed.scrollHeight;
}
