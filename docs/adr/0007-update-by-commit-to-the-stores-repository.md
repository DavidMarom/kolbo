# The Admin Panel updates a Store by a commit to its own repository

Vercel's one-click install copies Kolbo into the Merchant's GitHub account as a new repository. It has no shared history with Kolbo's, so `git merge` and GitHub's "Sync fork" don't work, and a Merchant who isn't technical has no way to get a new version. So the Admin Panel does it: it writes the files that a Release changed into the Store's repository, in one commit through GitHub's API. Vercel then builds it like any other push.

Without a history there is still a way to see what the Store changed. Git names a file by a hash of its content, which is the same in every repository. Comparing three lists of files (the installed Release, the new one and the Store's) gives the same answer as a merge that looks at whole files. What only the Release changed is written, what only the Store changed stays, and if both changed a file, nothing is updated.

The Merchant gives the Store a fine-grained GitHub token for that one repository. These were considered too:

- A Vercel token that deploys Kolbo's repository directly. It can't be limited to one project, and the next push to the Store's own repository would undo the update.
- A GitHub App. One for all Stores needs a central server to hold its key, which Kolbo doesn't have. One for each Store would commit as a bot, which Vercel can refuse to deploy on the free plan.
- A GitHub workflow in the Store's repository. Vercel leaves workflows out of the copy, and starting one from the Admin Panel needs a token as well.

## Consequences

- Every merge to `main` is a Release with its own version and tag, and a released tag must never move. Otherwise a Store looks as if it was changed.
- The token can change the Store's code. It's kept in the database like Tranzila's secret, and is never in a Backup.
- A Store runs what is released in the repository that `UPSTREAM` names in `src/updates/version.ts`, so whoever can merge to its `main` can reach every Store that updates.
- A Docker container can't replace itself without control over the server's Docker, which isn't worth the risk. There the screen only tells.
