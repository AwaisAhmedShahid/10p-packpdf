# Deploying 10Pearls PackPDF to Microsoft Azure

This guide walks 10Pearls DevOps / IT admins through provisioning Azure Static Web Apps, configuring a single-tenant **Microsoft Entra ID** App Registration restricted to `@10pearls.com` employees, and enabling automated GitHub Actions deployment.

---

## 1. Create the Single-Tenant Microsoft Entra ID App Registration

1. Open the **Azure Portal** → **Microsoft Entra ID** → **App registrations** → **New registration**.
2. Fill in:
   - **Name:** `10Pearls PackPDF`
   - **Supported account types:** **Accounts in this organizational directory only (Single tenant)** — *critical: never choose multi-tenant or personal Microsoft accounts*.
   - **Redirect URI:**
     - Platform: **Single-page application (SPA)**
     - URI: `https://<your-swa-hostname>` (and later `https://packpdf.10pearls.com` if using a custom domain).
     - For local developer testing against live Entra ID, you may optionally add `http://127.0.0.1:47231`.
3. Click **Register**, then copy:
   - **Application (client) ID** → `VITE_AZURE_CLIENT_ID`
   - **Directory (tenant) ID** → `VITE_AZURE_TENANT_ID`
4. **Authentication hardening:**
   - Under **Authentication**, confirm **Implicit grant and hybrid flows** checkboxes (**Access tokens** and **ID tokens**) are **UNCHECKED**. The app exclusively uses **OAuth 2.0 Authorization Code Flow with PKCE**.
5. **Token Configuration (block B2B guests reliably):**
   - Go to **Token configuration** → **Add optional claim** → **ID** token → select **`acct`** (Account type: `0` = tenant member, `1` = external B2B guest).
   - The app checks `acct === 1`, `#EXT#` UPNs, `tid === VITE_AZURE_TENANT_ID`, and exact `@10pearls.com` domain match.
6. **API Permissions:**
   - Only delegated OpenID permissions are used: `openid`, `profile`, `email`. No Microsoft Graph write or directory scopes are required, so no admin consent prompt is needed.
7. **(Optional) Restrict via Enterprise Application Assignment:**
   - Go to **Enterprise applications** → `10Pearls PackPDF` → **Properties** → set **Assignment required?** to `Yes` if you want to restrict access to specific Entra ID security groups instead of all `@10pearls.com` employees.

---

## 2. Provision Azure Static Web Apps with Bicep

```bash
# 1. Log in to Azure and select the 10Pearls subscription
az login
az account set --subscription "<subscription-id>"

# 2. Create a resource group
az group create \
  --name rg-tenpearls-packpdf-prod \
  --location eastus2

# 3. Copy and customize parameters
cp infra/main.bicepparam.example infra/main.bicepparam

# 4. Deploy the Static Web App
az deployment group create \
  --resource-group rg-tenpearls-packpdf-prod \
  --template-file infra/main.bicep \
  --parameters infra/main.bicepparam
```

Retrieve the deployment token for GitHub Actions:

```bash
az staticwebapp secrets list \
  --resource-group rg-tenpearls-packpdf-prod \
  --name tenpearls-packpdf \
  --query "properties.apiKey" -o tsv
```

---

## 3. Configure GitHub Actions (`production` Environment)

In your GitHub repository, open **Settings → Environments → New environment (`production`)** and add:

### Environment Variables (`vars`)
| Name | Value |
| --- | --- |
| `VITE_AZURE_CLIENT_ID` | Entra ID Application (client) ID (UUID) |
| `VITE_AZURE_TENANT_ID` | 10Pearls Entra ID Directory (tenant) ID (UUID) |
| `VITE_ALLOWED_EMAIL_DOMAIN` | `10pearls.com` |
| `VITE_MAX_IMAGES_PER_JOB` | `100` (optional; range `1`–`500`) |
| `VITE_AZURE_REDIRECT_URI` | Optional custom domain origin (e.g. `https://packpdf.10pearls.com`) |

### Environment Secrets (`secrets`)
| Name | Value |
| --- | --- |
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | Deployment API token retrieved in step 2 |

Push to `main` (or trigger **Deploy to Azure Static Web Apps** manually) to build and deploy.

---

## 4. Security & InfoSec Compliance Summary

- **Zero File Uploads:** Image reading, thumbnail creation, smart-row layout, and PDF rendering execute strictly inside the browser and a local Web Worker. No backend receives file bytes, filenames, or generated PDFs.
- **Strict Content Security Policy (CSP):** `apps/web/public/staticwebapp.config.json` restricts `connect-src` exclusively to `'self'` and `https://login.microsoftonline.com`, `script-src` to `'self'` (no `'unsafe-inline'`), and blocks framing via `frame-ancestors 'none'` + `X-Frame-Options: DENY`.
- **Fail-Closed Auth:** If `VITE_AZURE_CLIENT_ID` or `VITE_AZURE_TENANT_ID` is missing in a production build, the app refuses to start. The local dev SSO simulator (`VITE_DEV_AUTH_BYPASS`) is permanently disabled whenever `import.meta.env.PROD === true`.
- **Ephemeral Token Storage:** MSAL stores tokens in `sessionStorage` (never `localStorage`), automatically clearing sessions when the browser tab closes.
