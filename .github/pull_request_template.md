## Type

- [ ] Feature / fix landing on `main`
- [ ] Promote `main` → `staging`
- [ ] Promote `staging` → `prod`

## Merge method

- Landing on **`main`**: **Squash and merge** (one commit on `main`).
- Promoting to **`staging`** or **`prod`**: **Create a merge commit**. Do not squash or rebase.

## Path

```text
feature → main (squash) → staging (merge commit) → prod (merge commit)
```

- Feature PRs target **`main`** only. Do not open the same feature PR into `staging` or `prod`.
- `staging` PRs must come from **`main`**.
- `prod` PRs must come from **`staging`**.

## Checklist

- [ ] Target branch matches the type above
- [ ] Source branch matches the path above (for promotions)
- [ ] I will use the merge method in the table, not the other GitHub buttons
- [ ] No second squash of work that is already on `main`

## Summary

<!-- What is landing or being promoted? -->
