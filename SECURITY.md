# Security policy

## Reporting a vulnerability

Report it privately through GitHub: on the repository's **Security** tab, choose
**Report a vulnerability**, or open
[the form](https://github.com/Vydno/tf-diff-viz/security/advisories/new) directly.
Only the maintainers and you can read the report. You need a GitHub account.

If GitHub does not offer you the form, open an
[issue](https://github.com/Vydno/tf-diff-viz/issues) that says only that you have
a vulnerability to report. Put no details in it.

Please include:

- the version, tag or commit, and whether it is an action, the command line, the
  browser bundle, the History Worker or a template;
- what an attacker can do, and what they need for it;
- steps to reproduce it, with a plan made up for the purpose.

**Do not send a real plan, report or state file.** They can hold secrets. A few
lines of made-up configuration are enough; the plans in
[`examples/plans/`](examples/plans) hold invented values only.

## Which versions get fixes

Fixes go into the next release, and `v1` moves to it. Older versions are not
patched: to get a fix, use `@v1` or pin the new version. See
[docs/versioning.md](docs/versioning.md).

## What counts

For example:

- a value terraform marks sensitive that appears in any output without
  `show-sensitive`, or in any but the HTML report with it;
- a plan or a report file that runs a script in the report, or puts markup,
  mentions or links of its own into the comment, the job summary or a check run;
- a pull request that gets more out of the actions or the example workflows than
  [docs/security.md](docs/security.md) says it can;
- a way past the History Worker's access check, or to an object it should not
  serve.

Known limits are in [docs/security.md](docs/security.md): a secret that nothing
marks sensitive, for instance, is shown, because the plan does not tell it apart.
