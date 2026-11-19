# Owner Dashboard

A separate, view-only app for the owner. It reads the **same Supabase data** as the billing app and shows the same
analysis (Overview, Sales & Time, Menu Intelligence, Service Speed, Customer Insights, Parcel, Reports), with a layout
made for phones. There is no billing screen, no KDS and no settings in it.

## 1. Set up

```bash
npm install
cp .env.example .env      # then fill it in
npm run dev               # open the address it prints (works from your phone on the same Wi-Fi)
```

`.env`
```
VITE_SUPABASE_URL=...        # the SAME values as the billing app
VITE_SUPABASE_ANON_KEY=...
VITE_OWNER_PIN=1234          # optional PIN screen; leave empty for none
```

## 2. Deploy (own address, separate from the billing app)

`npm run build` creates `dist/`. Host it on Vercel / Netlify / Cloudflare Pages as a **new project**
(build command `npm run build`, output folder `dist`) and add the same three variables in the host's settings.
On the phone: open the address, then *Add to Home screen* to install it like an app.

## 3. What the owner sees

- Bottom bar: **Overview · Sales · Menu · Service · More** (Customers, Parcel, Reports are under *More*).
- Top: date chips (Today, Yesterday, 7 days, 30 days, Custom) and a branch switcher.
- Numbers refresh every minute while the app is open, and immediately when you come back to it.

## 4. About the PIN (please read)

The PIN keeps casual eyes out, but it is **not real security**: it is part of the app's code, and the Supabase key is
public in any web app. The data is as protected as it is in the billing app today. If you need real protection,
use Supabase Auth: make one owner account, enable row level security, and allow `select` only for that account.
I can add that as a next step.

## 5. Needed in Supabase

Nothing new for the sales tabs. **Service Speed** needs the `item_timeline` table from `item_timeline.sql`
(already created for the billing app).
