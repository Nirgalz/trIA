# trIA

Prototype de discussion avec Codex. Le développement se fait sur [main](https://github.com/Nirgalz/trIA/tree/main).

## Démarrer en local

Installe Node.js 22 ou plus récent et Codex CLI, puis authentifie le CLI avec `codex login`.

```sh
git clone --branch main https://github.com/Nirgalz/trIA.git
cd trIA
node dev/server.mjs
```

Ouvre http://127.0.0.1:4173. Le serveur utilise le CLI installé (exécutable natif ou installation npm) et se limite à la boucle locale. Pour une installation personnalisée, définis CODEX_BIN avec le chemin absolu du binaire natif. Aucun paquet npm à installer dans le projet.

## GitHub Pages

Dans Settings → Pages, sélectionne « Deploy from a branch », puis `main` et `/docs`. La page statique propose un lien vers la discussion locale. Lance d’abord le serveur sur ton ordinateur.

## Organisation

- `docs/` contient le HTML, le thème et les modules navigateur. Le client HTTP lit le flux NDJSON. La discussion et le journal ont des vues distinctes.
- `dev/server.mjs` sert les fichiers publics et contrôle les requêtes locales.
- `dev/codex.mjs` lance Codex en lecture seule et transmet ses événements. Chaque envoi inclut les échanges réussis de l’onglet dans une exécution éphémère. Le journal conserve les événements du CLI, les diagnostics et les événements applicatifs, même panneau fermé.
- Les messages et le journal restent en mémoire dans l’onglet jusqu’au rechargement. Les prompts sont traités par le fournisseur configuré dans Codex CLI.
