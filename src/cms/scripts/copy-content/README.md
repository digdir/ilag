# Copying tt02's content to production, once

Replaces **all content in production** with the content in tt02. Collections,
globals, units and people go over with their IDs, relations, versions, drafts
and uploaded files.

| Data | What happens |
| --- | --- |
| Users, roles and API keys | Production keeps its own. Users stay linked to their person, matched on employee number. |
| Feedback, import runs, jobs and preferences | Not copied. The copy refuses to run while production has feedback, since it points at content that is replaced. |

Content from production can only be put back into production. Copying it to a
test environment needs a decision about personal data first.

The databases are only reachable from inside the cluster, so the script runs in
the CMS's pod, with the pod's own login. It needs `kubectl` with access to
`pods/exec` in the namespace `product-ilag` in both clusters.

## Before

1. Remove the test data in tt02 (**Testdata** in the admin panel), and check for
   test data that has been edited, which is kept.
2. Deploy the commit that runs in tt02 to production. The script refuses if the
   migrations differ.
3. Ask everyone to stop editing in both environments, and don't merge to `main`:
   a deploy restarts tt02's CMS, and uploaded files are lost.

## Running it

Work in a folder outside the repository: the files hold personal data and
unpublished drafts. `<tt02>` and `<prod>` are your `kubectl` contexts.

```bash
# In the repository: makes dist/copy-content.mjs.
pnpm build:copy-content

# Puts the script in both pods.
kubectl --context <tt02> -n product-ilag exec -i deploy/ilag-cms -c cms -- sh -c 'cat > /tmp/copy-content.mjs' < <repository>/dist/copy-content.mjs
kubectl --context <prod> -n product-ilag exec -i deploy/ilag-cms -c cms -- sh -c 'cat > /tmp/copy-content.mjs' < <repository>/dist/copy-content.mjs

# Exports tt02, and backs up production. Read the warnings.
kubectl --context <tt02> -n product-ilag exec -i deploy/ilag-cms -c cms -- node /tmp/copy-content.mjs export > tt02.json.gz
kubectl --context <prod> -n product-ilag exec -i deploy/ilag-cms -c cms -- node /tmp/copy-content.mjs export > prod-backup.json.gz

# Tries the copy in production and rolls it back.
kubectl --context <prod> -n product-ilag exec -i deploy/ilag-cms -c cms -- node /tmp/copy-content.mjs import < tt02.json.gz

# Does it.
kubectl --context <prod> -n product-ilag exec -i deploy/ilag-cms -c cms -- node /tmp/copy-content.mjs import --apply < tt02.json.gz
```

The database copy is one transaction: it all goes in, or nothing changes. To
undo it, import `prod-backup.json.gz` the same way.

## After

- Check the front page, a team, a mandate with a draft and the search.
- Correct links to tt02 in the tables the export warned about.
- Upload again the files the export listed as missing. Uploaded files are lost
  whenever the CMS's pod restarts, also in production, until they are in Blob
  Storage (see «TODO» in `syncroot/README.md`).
- Delete `tt02.json.gz`, and `prod-backup.json.gz` when it is no longer needed.
