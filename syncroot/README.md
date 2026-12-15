# Deploying ilag to DIS

ilag runs on DIS Core (Digdir Infrastructure Services) in `tt02` and `prod`,
in the namespace `product-ilag`. Deployment is pull-based: GitHub Actions publish the
manifests in this folder as an OCI artifact, and Flux in the cluster applies
them. Nothing in this repository talks to the cluster.

```
build-images.yml        ghcr.io/digdir/ilag-{cms,web}:<sha>
       │
publish-syncroot.yml    oci://altinncr.azurecr.io/ilag/syncroot:<env>       → Flux in dis-core
                        oci://altinncr.azurecr.io/ilag/edge-syncroot:<env>  → Flux in dis-edge (by hand)
       │
dis-core pulls the images through altinncr's cache:
altinncr.azurecr.io/ghcr.io/digdir/ilag-{cms,web}:<sha>
```

The Azure resources (database, Key Vault, managed identities) are declared here
as custom resources and created by the DIS operators, not in Terraform.

## Layout

```
syncroot/              dis-core, oci://altinncr.azurecr.io/ilag/syncroot:<env>
  base/
    platform.yaml        identities ilag-cms and ilag-db-admin, the DatabaseServer and
                         Database ilag (PostgreSQL 17), the Vault ilag and the
                         ExternalSecret ilag-cms with the CMS's secrets
    httproute.yaml       Traefik route: /admin, /api, /_next to the CMS, the rest to the frontend
    cms.yaml             Deployment, Service and Linkerd policy for src/cms
    web.yaml             ServiceAccount, Deployment, Service and Linkerd policy for src/web
  tt02/  prod/            overlays: image tags, URLs, Entra group, server size
edge-syncroot/         dis-edge, oci://altinncr.azurecr.io/ilag/edge-syncroot:<env>
  base/route.yaml        Envoy Backend, BackendTLSPolicy and HTTPRoute to the dis-core name
  tt02/  prod/            overlays: edge and core hostnames
```

The overlay folder name is the OCI tag, and Flux reads the folder of the same
name. Each environment is its own cluster, so the same names in `base/` (the
`Vault`, the `DatabaseServer`, the identities) become separate Azure resources
in tt02 and prod.

## Hostnames and paths

| Environment | Public (dis-edge) | Core (dis-core) |
| --- | --- | --- |
| tt02 | `ilag.tt02.dis.altinn.cloud` | `ilag.tt02.dis-core.altinn.cloud` |
| prod | `ilag.prod.dis.altinn.cloud` | `ilag.prod.dis-core.altinn.cloud` |

The edge forwards everything on the public name to the core name, rewriting
the Host header. On dis-core the CMS and the frontend share the hostname:
`/admin`, `/api` and `/_next` go to the CMS (Payload's admin panel, its REST
and GraphQL API and Next.js's assets), and every other path to the frontend.
Since both are on one origin, the session cookie, CORS and CSRF need nothing
extra. The frontend's server reaches the CMS on the public name, through the
edge: the overlay's `ilag-web-config` sets `CMS_URL`, which the frontend reads
when it starts. The images hold no environment's URLs, so the same image runs
in every environment.

tt02 and prod use the same Entra ID app registration. It needs a redirect URI
for each public name,
`https://ilag.<env>.dis.altinn.cloud/api/brukere/oauth/entra/callback`. The CMS
builds it from `NEXT_PUBLIC_SERVER_URL`, so the Host rewrite doesn't affect it.

## Deploying

- **tt02** deploys on every push to `main`: `build-images.yml` builds both
  images tagged with the commit sha and calls `publish-syncroot.yml` for tt02
  with that sha. It publishes only `syncroot/`.
- **prod** deploys only by hand: run **Publish syncroots** with `prod`. It
  takes the image tag from the syncroot last published to tt02
  (`oci://altinncr.azurecr.io/ilag/syncroot:tt02`), so prod gets exactly the
  images tt02 runs, and refuses an image tag typed in. The manifests come from
  the head of `main`. It doesn't wait for tt02 to be healthy: check tt02 first.
- **The edge route** (`edge-syncroot/`) is published only when someone runs
  **Publish syncroots** by hand with **publish-edge** ticked. That makes ilag
  public; see «Before the first deploy».
- **Roll back** tt02 by running **Publish syncroots** with an older sha, and
  prod by promoting again after that. That only
  moves the image tag: the manifests still come from the head of `main`, and
  database migrations are not reverted. Left empty, it deploys the head of
  `main`.

The overlay keeps `newTag: will-be-replaced` in git. The publish workflow
writes the real tag before it pushes, and `syncroot-validate.yml` fails if a
real tag is committed. A fixed tag such as `latest` would never roll the
Deployment, since Flux sees the same manifests.

`publish-syncroot.yml` doesn't check that the image exists. A sha that
`build-images.yml` hasn't built shows up as `ImagePullBackOff` in the cluster.

## Database

The CMS connects without a password. The database operator publishes the
ConfigMap `ilag-ilag-cms-dis-pgsql` (`host`, `port`, `dbname`, `user`,
`sslmode`), which the Deployment passes on as `DB_*`. The CMS then logs in
with an Entra ID token for its workload identity
(`src/cms/src/utils/database.ts`). Without `DB_HOST`, as on a developer
machine, it uses `DATABASE_URL`.

With `NODE_ENV=production` Payload doesn't push the schema. It runs the
migrations in `src/cms/src/migrations/` when the CMS starts, as the `ilag-cms`
identity, which owns the database. The tables are in the schema `ilag`, the
only one the operator lets the CMS create in; the CMS takes the schema name
from `DB_NAME`. After changing a collection, create a migration with
`pnpm migrate:create <name>` and commit it. The script sets `DB_NAME=ilag`;
without it Payload writes the migration for the schema `public`, which fails
on DIS.

Each overlay gives its environment's admin group the vault (`groupObjectId`),
Owner on the database and the server's `debugAccess`:

| Environment | Group | Object ID | Server |
| --- | --- | --- | --- |
| tt02 | DIS AKS Admin Dev ILAG | `8784dc9b-88aa-4bcb-a0b3-84a115524e12` | `serverType: dev` |
| prod | DIS AKS Admin Prod ILAG | `da89cbd5-20b4-4f40-a1dd-2c4a534b46ba` | `serverType: prod` |

Everyone in the prod group can read and change all data in prod, past
Payload's access control, so keep the group small. Membership is managed
outside this repository. The database is kept if the resource is deleted
(`deletionPolicy: Retain`).

`TEST_DATA=on` in the tt02 overlay lets administrators add and remove the
test data in the admin panel; see «Test data in a test
environment» in the root README. Never set it in prod: `syncroot-validate.yml`
fails if the rendered prod overlay has it.

## Secrets

The `ExternalSecret` in `platform.yaml` copies these from the Key Vault the
`Vault` resource creates into the Secret `ilag-cms`:

| Key in Key Vault | Becomes |
| --- | --- |
| `payload-secret` | `PAYLOAD_SECRET`, generated once per environment (`openssl rand -hex 32`) and never changed |
| `entra-client-secret` | `ENTRA_CLIENT_SECRET` |

Someone in the environment's admin group writes them after the first
reconcile, when the vault exists. Give prod its own client secret on the app
registration, so one environment's can be rotated without the other. Until then the CMS stays in `CreateContainerConfigError`.
`ENTRA_TENANT_ID` and `ENTRA_CLIENT_ID` are not secret and are set in the
overlay's `ilag-cms-config`. While they are empty, Entra ID login is off and
only email and password work.

## Before the first deploy

These apply to each environment. For prod, the platform team also sets up Flux
for `ilag/syncroot:prod` in dis-core and `ilag/edge-syncroot:prod` in dis-edge.

- The GitHub environment needs no setup: the first run creates it, with no
  branch limit or required reviewers. Only people with write access can run
  the workflow, and its `if: github.ref == 'refs/heads/main'` stops runs from
  other branches, so anyone with write access can promote tt02 to prod. The
  `DIS_SYNCROOT_AZURE_*` secrets are repository secrets, shared by every
  environment. Branch protection (only `main`, set by a repository admin under
  Settings → Environments) may be added to `tt02` and `prod` later.
- Add the environment's redirect URI to the app registration.
- Write the two vault secrets after the first reconcile.
- Make the GHCR packages `ilag-cms` and `ilag-web` public, or give altinncr's
  cache rule for `ghcr.io/digdir/*` credentials for them.
- Go public in this order: deploy to dis-core, create the first administrator
  in `/admin`, and only then publish the edge route by hand.
  The database starts empty and the first user to open `/admin` becomes
  administrator. The core name can't be reached from a laptop, so run
  `kubectl -n product-ilag port-forward svc/ilag-cms 3000:80` and open
  <http://localhost:3000/admin>.

## TODO

- **Blob storage.** Uploaded media go to an `emptyDir` and are lost when the
  CMS pod restarts. Move them to Azure Blob Storage once the platform offers
  it, then allow more than one CMS replica.
- **Separate hostnames** for the frontend and the CMS, if wanted. That needs a
  new allowed host in the platform's edge tenant.
- **Health endpoint for the frontend.** Its probes only open a TCP
  connection, because every page needs a login or the CMS.
- **Ansattmottak.** The import endpoints are reachable through the public
  edge, protected by the integration user's API key. Decide whether the edge
  should restrict them.

## Working on the manifests

```bash
kustomize build syncroot/tt02
kustomize build syncroot/prod
kustomize build edge-syncroot/tt02
kustomize build edge-syncroot/prod

kustomize build syncroot/tt02 | kubeconform -strict -summary \
  -schema-location default \
  -schema-location 'https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json' \
  -skip 'application.dis.altinn.cloud/v1alpha1/ApplicationIdentity,storage.dis.altinn.cloud/v1alpha1/Database,storage.dis.altinn.cloud/v1alpha1/DatabaseServer,vault.dis.altinn.cloud/v1alpha1/Vault' \
  -
```

`syncroot-validate.yml` does this for both overlays on every pull request
that touches them. The dis-* kinds have no published schemas and are only
checked by the operators.

Flux substitutes `${VAR}` in these manifests (postBuild substitution is on for
`product-ilag`). Use Kubernetes' `$(VAR)` in env values, and keep secrets out
of the manifests.
