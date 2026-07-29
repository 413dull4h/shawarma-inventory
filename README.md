# Shawarma Inventory — Stage 5

A mobile-friendly internal SPA for ingredient requests, suppliers, purchasing, deliveries, and employee access management.

## Stage 5 adds

- Three roles: `super_admin`, `admin`, and `employee`
- Super-admin-only employee creation
- Super-admin-only promotion and demotion of admins
- Protected super-admin account
- Admins can manage shop operations and employee access
- Online employee creation through a Yandex Identity Hub user pool
- Netlify + Yandex Cloud deployment guide

## Role permissions

### Employee

- Add ingredients
- Create requests
- Edit their own requests before ordering
- Receive deliveries
- Complete received requests

### Admin

- Everything an employee can do
- Archive and restore ingredients
- Manage suppliers
- Create and cancel purchase orders
- Cancel or delete eligible requests
- View the activity log
- Enable or disable employee accounts
- Cannot create accounts or change roles

### Super admin

- Everything an admin can do
- Create employee and admin accounts
- Promote employees to admin
- Demote admins to employee
- Enable or disable admins
- Super-admin accounts cannot be edited through the app

## Run demo mode on Windows

Double-click:

```text
run-demo.cmd
```

Or run these commands separately:

```bat
copy .env.example .env
npm install
npm run dev
```

Open the local address shown by Vite, normally:

```text
http://localhost:5173
```

## Demo accounts

```text
Super admin
owner@shawarma.local
owner123

Admin
admin@shawarma.local
admin123

Employee
employee@shawarma.local
employee123
```

## Test the new role flow

1. Log in as the super admin.
2. Open **Team & admin**.
3. Create a new employee with a temporary password.
4. Sign out and test the new account.
5. Log in as the super admin again.
6. Promote that employee to admin.
7. Log in as the regular admin and confirm that the regular admin cannot create users or change roles.

## Production architecture

```text
React/Vite SPA on Netlify
          ↓ OIDC login
Yandex Identity Hub user pool
          ↓ signed ID token
Yandex API Gateway
          ↓
Yandex Cloud Function
          ├── YDB Serverless
          └── Identity Hub User.Create API
```

The browser never receives YDB credentials or a Yandex Cloud service-account token.

## Online deployment

Follow [ONLINE-DEPLOYMENT.md](./ONLINE-DEPLOYMENT.md).

## Cloud files

```text
backend/migrations/001_schema.yql
backend/migrations/002_purchasing.yql
backend/deploy/package-function.ps1
backend/deploy/api-gateway.openapi.yaml
backend/.env.example
```

No new YDB migration is required when upgrading from Stage 4 because the existing `users.role` column already stores the new role values.

## Important cloud limitation

The Yandex Identity Provider `User.Create` REST API used for in-app employee creation is currently documented by Yandex as a test/beta API. The application handles errors, but Yandex may change this API. If account creation fails, create the local user manually in Identity Hub; after their first login, the application creates their profile automatically as an employee. The super admin can then promote them.
