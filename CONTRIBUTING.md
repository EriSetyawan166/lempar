# Contributing

## Layout

| Path                   | Contents                                                         |
| ---------------------- | ---------------------------------------------------------------- |
| `src/lib/engine`       | Conversion. `index.ts` is the only entry point for the interface |
| `src/lib/fit.ts`       | Search for the best quality under a size limit                   |
| `src/lib/recipe.ts`    | Recipes, shared links and suggested goals                        |
| `src/ui`, `src/styles` | Interface. Read [DESIGN.md](DESIGN.md) first                     |
| `build`                | Vite plugins, including the service worker                       |
| `tests`, `e2e`         | Vitest unit tests and Playwright tests in Chrome                 |

Decoding and encoding run in a small pool of web workers. A cancelled job ends its worker.

## Checks

```sh
pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e
```

The HEIC test needs a sample at `e2e/samples/example.heic` and is skipped without it. One is
available in the [libheif repository](https://github.com/strukturag/libheif/tree/master/examples).

## Dependencies

`pnpm-workspace.yaml` rejects versions younger than seven days, versions whose publishing trust
dropped, and install scripts. If pnpm rejects a package, choose another version or package. Do not
add an exception without finding out why.

## Commits and releases

Commits follow [Conventional Commits](https://www.conventionalcommits.org) and versions follow
[Semantic Versioning](https://semver.org). `fix:` raises the patch version and `feat:` the minor
version. Release Please turns the commits on `main` into a release pull request; merging it updates
`CHANGELOG.md` and creates the tag.
