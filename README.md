# Vedika Billing: deployment (no Wrangler, no build step)
1. Create a private GitHub repository and upload everything in this folder.
2. Cloudflare dashboard > Storage & Databases > D1 > Create: `vedika-billing`.
3. Nothing else to run: the app creates its tables on first use.
4. Workers & Pages > Create > Pages > Connect to Git. Framework: None. Build command: empty. Output directory: `public`.
5. Project > Settings > Bindings > Add > D1: variable `DB`, database `vedika-billing`. Then redeploy. No environment variables are needed.
6. **Before entering real data**, turn on Access: Pages project > Settings > Enable access policy. This covers only preview URLs at first. In Zero Trust > Access > Applications, edit that application, delete the `*` in the hostname and save, so `yourproject.pages.dev` is protected. Then enable the preview policy again. Allow only your email. Check in a private window that a login code is requested.

## Daily use
Register patient and caregiver > Active Cases > Open new case > bill > receive payment. To end care, choose Manage and set the end date; the case closes when all balances are zero.
Mistakes are voided, not deleted. Overpayments and advances are not accepted.

## Updates and backups
Push to GitHub to redeploy. Download a backup from Settings weekly and before updates. 
hii