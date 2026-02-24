# Templates

Copy from here when creating new files. Never modify these files directly.

| Target | Command |
|--------|---------|
| New page | `cp templates/boilerplate.html [page].html` |
| New component | `cp templates/component.js web-components/[name].js` + `cp templates/organism.css styles/organisms/[name].css` |
| New effect module | `cp templates/effect.js scripts/effect.[name].js` |
| New pure module | `cp templates/pure.js scripts/pure.[name].js` |

After creating organism CSS, add `@import "./organisms/[name].css";` to `styles/main.css`.
