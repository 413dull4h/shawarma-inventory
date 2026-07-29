# Put Stage 5 online

This guide creates a shared online application using Netlify, Yandex Identity Hub, API Gateway, Cloud Functions, and YDB Serverless.

## What you need before starting

- A GitHub account
- A Netlify account
- A Yandex Cloud account
- An active or trial Yandex Cloud billing account
- The extracted Stage 5 project

Keep a text file for IDs and URLs collected during setup.

---

## Part 1 — Put the frontend on Netlify temporarily

The first deployment can stay in demo mode. Its purpose is to obtain the final Netlify site URL.

1. Create a new private GitHub repository.
2. Upload or push all Stage 5 project files to that repository.
3. In Netlify, choose **Add new site → Import an existing project**.
4. Connect GitHub and select the repository.
5. Use:

```text
Build command: npm run build
Publish directory: dist
```

6. Deploy the site.
7. Copy the Netlify address, for example:

```text
https://your-shop-name.netlify.app
```

The site will still use demo browser storage at this point.

---

## Part 2 — Create a Yandex Identity Hub user pool

1. Open Yandex Identity Hub.
2. Create an organization if you do not already have one.
3. Open **User pools**.
4. Select **Create user pool**.
5. Give it a name such as `shawarma-employees`.
6. Keep password editing enabled so employees can change passwords.
7. Copy the **User pool ID**. You will use it as `USERPOOL_ID`.
8. Open the pool and manually create the first local user for yourself.
9. Copy your new local user's **user ID**. You will use it in `SUPER_ADMIN_SUBJECTS`.

The first user must be created manually because the app is not connected yet. After setup, the super admin can create other users from inside the app.

---

## Part 3 — Create the OIDC SPA

1. In Identity Hub, open **Applications**.
2. Create an **OIDC application**.
3. Select the **Single-Page Application** type.
4. Add these redirect addresses:

```text
https://YOUR-NETLIFY-SITE.netlify.app/auth/callback
http://localhost:5173/auth/callback
```

5. Add these post-logout addresses:

```text
https://YOUR-NETLIFY-SITE.netlify.app/login
http://localhost:5173/login
```

6. Enable the standard scopes needed by the app:

```text
openid email profile groups
```

7. Copy the following values from the OIDC app:

```text
Client ID
Issuer / authority
OpenID configuration URL, if shown
```

8. Open the OIDC application's access settings.
9. Grant application access to the group containing all users from your new user pool.

This makes newly created pool users able to sign in without adding them one by one to the OIDC app.

---

## Part 4 — Create YDB Serverless

1. In the Yandex Cloud console, create a **YDB Serverless** database.
2. Copy its full connection string.
3. Open the database **Navigation** page.
4. Choose **New SQL query**.
5. Open this local file and paste all of it into the query editor:

```text
backend/migrations/001_schema.yql
```

6. Run the query.
7. Create another SQL query and run:

```text
backend/migrations/002_purchasing.yql
```

8. Verify that these tables exist:

```text
users
ingredients
requests
activity_logs
suppliers
purchase_orders
purchase_receipts
```

If you already used Stage 4 online, do not rerun migrations that already succeeded.

---

## Part 5 — Create the Cloud Function service account

Create a service account such as:

```text
shawarma-backend-sa
```

Give it only the permissions required by the backend:

```text
ydb.editor
organization-manager.userpools.userAdmin
```

Assign `ydb.editor` for the YDB database or its folder.

Assign `organization-manager.userpools.userAdmin` for the employee user pool. This allows the function to create local Identity Hub users, change their account data, and manage their activation.

Do not put service-account keys in the frontend or GitHub repository. The Cloud Function receives a temporary IAM token through its invocation context.

---

## Part 6 — Package and create the Cloud Function

Open Command Prompt in the Stage 5 project folder and run:

```bat
powershell -ExecutionPolicy Bypass -File .\backend\deploy\package-function.ps1
```

This creates:

```text
backend\function.zip
```

In Yandex Cloud Functions:

1. Create a function named `shawarma-inventory-api`.
2. Create a version using the ZIP archive.
3. Runtime: **Node.js 22**.
4. Entry point:

```text
src/index.handler
```

5. Attach the `shawarma-backend-sa` service account.
6. Add these environment variables:

```text
YDB_CONNECTION_STRING=<your full YDB connection string>
YDB_METADATA_CREDENTIALS=1
USERPOOL_ID=<your Identity Hub user pool ID>
SUPER_ADMIN_SUBJECTS=<your first local user ID>
SUPER_ADMIN_GROUP=shawarma-super-admins
ADMIN_SUBJECTS=
ADMIN_GROUP=shawarma-admins
ALLOWED_ORIGIN=https://YOUR-NETLIFY-SITE.netlify.app
ALLOW_DEV_AUTH=false
```

7. Save the function version.
8. Copy the **Cloud Function ID**.

`SUPER_ADMIN_SUBJECTS` is the bootstrap protection. The listed user will always become `super_admin` on login.

---

## Part 7 — Create the API Gateway service account

Create another service account, for example:

```text
shawarma-gateway-sa
```

Grant it:

```text
functions.functionInvoker
```

Grant this role for the backend function.

Copy the gateway service account ID.

---

## Part 8 — Create API Gateway

Open:

```text
backend/deploy/api-gateway.openapi.yaml
```

Replace every placeholder:

```text
<API_GATEWAY_SERVICE_ACCOUNT_ID>
<NETLIFY_SITE_ORIGIN>
<CLOUD_FUNCTION_ID>
<YANDEX_OPENID_CONFIGURATION_URL>
<YANDEX_OIDC_ISSUER>
<YANDEX_OIDC_CLIENT_ID>
```

Use the exact Netlify origin without a trailing slash:

```text
https://YOUR-NETLIFY-SITE.netlify.app
```

Create an API Gateway using the edited OpenAPI specification.

After creation, copy the API Gateway public domain, for example:

```text
https://xxxxxxxx.apigw.yandexcloud.net
```

Test the public health endpoint in a browser:

```text
https://xxxxxxxx.apigw.yandexcloud.net/health
```

A successful response contains an `ok` status and database information.

---

## Part 9 — Switch Netlify from demo to cloud

In Netlify, open the site and add these environment variables under the build environment:

```text
VITE_APP_MODE=cloud
VITE_API_BASE_URL=https://xxxxxxxx.apigw.yandexcloud.net
VITE_YANDEX_OIDC_AUTHORITY=<OIDC authority / issuer>
VITE_YANDEX_OIDC_METADATA_URL=<OpenID configuration URL, optional if authority discovery works>
VITE_YANDEX_OIDC_CLIENT_ID=<OIDC client ID>
VITE_YANDEX_OIDC_REDIRECT_URI=https://YOUR-NETLIFY-SITE.netlify.app/auth/callback
VITE_YANDEX_OIDC_POST_LOGOUT_URI=https://YOUR-NETLIFY-SITE.netlify.app/login
```

Trigger a new Netlify deployment.

The `_redirects` and `netlify.toml` files are already included, so SPA routes should work after browser refresh.

---

## Part 10 — First online login

1. Open the Netlify site.
2. Select **Sign in with Identity Hub**.
3. Sign in with the first local user created manually.
4. The backend reads the user's OIDC subject ID.
5. Because that ID is in `SUPER_ADMIN_SUBJECTS`, the app assigns the protected `super_admin` role.
6. Open **Team & admin**.
7. Create an employee account.
8. Give the username and temporary password to the employee securely.
9. The employee can now sign in through Identity Hub.

---

## Upgrade from Stage 4 online

1. Replace the frontend repository files with Stage 5.
2. Package and upload the new Cloud Function version.
3. Add these function environment variables:

```text
USERPOOL_ID
SUPER_ADMIN_SUBJECTS
SUPER_ADMIN_GROUP
```

4. Replace the API Gateway specification because Stage 5 adds `POST /users`.
5. Redeploy Netlify.
6. No database schema migration is required for the role hierarchy.

---

## Troubleshooting

### The app says the account is not a super admin

Confirm that `SUPER_ADMIN_SUBJECTS` exactly matches the `sub` / user ID of the account used to log in. Upload a new function version after changing an environment variable.

### Creating an employee returns permission denied

Confirm that the Cloud Function's attached service account has:

```text
organization-manager.userpools.userAdmin
```

for the correct user pool.

### A new employee cannot open the OIDC app

Assign the user pool's all-users group to the OIDC application's access list.

### The app logs in but API calls fail

Check that the API Gateway JWT issuer and audience exactly match the OIDC application values. Also check that the frontend uses the correct gateway URL.

### Netlify shows 404 after refreshing a page

Confirm that `public/_redirects` was deployed and contains:

```text
/* /index.html 200
```

### In-app employee creation fails unexpectedly

Yandex currently marks the Identity Provider `User.Create` API as test/beta. Create the local user manually in the user pool as a fallback. After first login, the app creates an employee profile automatically, and the super admin can promote it.
