# Examples

- [`hosting/`](hosting): Terraform templates for private report storage. Copy
  one directory and follow its README.
- [`workflows/`](workflows): workflows that publish to that storage.
- [`single-workspace.yml`](single-workspace.yml), [`matrix.yml`](matrix.yml),
  [`fork-safe.yml`](fork-safe.yml): workflows that need no storage. The last one
  is for pull requests from forks.
- [`plans/`](plans): example plans to try the report on.
