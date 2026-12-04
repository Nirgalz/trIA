# trIA

Prototype de discussion avec Codex. Le développement se fait sur [main](https://github.com/Nirgalz/trIA/tree/main).

## Démarrer en local

Installe Node.js 22 ou plus récent et Codex CLI, puis authentifie le CLI avec `codex login`.

Depuis le dossier de travail du dépôt, lance le serveur une fois par session.

```sh
node dev/server.mjs
```

Ouvre http://127.0.0.1:4173. Le serveur utilise le CLI installé (exécutable natif ou installation npm) et se limite à la boucle locale. Pour une installation personnalisée, définis CODEX_BIN avec le chemin absolu du binaire natif. Aucun paquet npm à installer dans le projet.

Le serveur surveille `docs/`. Les styles sont actualisés sur place. Une modification du HTML ou du JavaScript recharge la page dès la fin du tour Codex en cours, en conservant la conversation, le brouillon et le journal. Ce transfert est limité à l’onglet et consommé au chargement suivant. Un rafraîchissement manuel ouvre toujours une nouvelle discussion. Pour modifier aussi les modules du serveur avec redémarrage automatique, utilise `node --watch dev/server.mjs`.

## GitHub Pages


Dans Settings → Pages, sélectionne « Deploy from a branch », puis `main` et `/docs`. La page statique propose un lien vers la discussion locale. Lance d’abord le serveur sur ton ordinateur.

## Organisation

- `docs/` contient le HTML, le thème et les modules navigateur. Le client HTTP lit le flux NDJSON. La discussion et le journal ont des vues distinctes.
- `dev/server.mjs` sert les fichiers publics et contrôle les requêtes locales.
- `dev/codex.mjs` lance Codex en lecture seule et transmet ses événements. Chaque envoi inclut les échanges réussis de l’onglet dans une exécution éphémère. Le journal conserve les événements du CLI, les diagnostics et les événements applicatifs, même panneau fermé.
- Les messages et le journal restent en mémoire dans l’onglet jusqu’au rechargement. Les prompts sont traités par le fournisseur configuré dans Codex CLI.
