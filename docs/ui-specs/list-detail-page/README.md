# ListDetailPage development fixture

This fixture uses the public UI and theme entries to render the shared
ListDetailPage frame with synthetic records. It covers default frame behavior.
Consumers still own their collection content, detail actions and draft policy.

From an Agent Common checkout:

```sh
pnpm install --frozen-lockfile
pnpm build
node docs/ui-specs/list-detail-page/build.mjs
```

Open `dist/list-detail-page/index.html` in a browser. The HTML is self-contained
and runs offline. The package's normal build and published files are unchanged.

- In a wide window, select a sample and use Left, Right, Home or End on
  the focused separator to resize the list.
- In a narrow window, open a sample and confirm that its detail heading takes
  focus. Back returns focus to the selected row. The Layered layout control
  enables the same navigation in a wide window.
- Use Dark theme to check the shared frame in both color schemes.

The package owns its public frame and its default presentation. This development
fixture precedes the separately selected, versioned implementation record.
