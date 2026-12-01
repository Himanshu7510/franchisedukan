# FranchiseDukan – Franchise Marketplace

This is a full website and admin panel for **franchisedukan.com**. It is built with Node.js and Express, and it stores everything in a single SQLite database file. There is no separate database server to set up.

## Features

**Public website**
- Animated preloader that shows the logo first. It plays once per visit, then the site appears.
- Home page sections: animated hero with brand search, counters, the services grid, featured brands, categories, investment ranges, a "Data you can trust" leaderboard, how it works (investor, brand and partner tabs), pricing (free listing plus success fee), loan EMI calculator, resale and property blocks, commission program, testimonials, FAQ, blog and a call to action.
- **Brands:** filter by category, budget, state and model, and sort by rating, success rate or outlets.
- **Brand page:** ratings and reviews (visitors can submit reviews, which you moderate), success-rate ring, rating ring, growth CAGR, a year-by-year growth chart, highlights, support, an enquiry form, a loan option and similar brands.
- **List Your Brand (free):** brands submit themselves. The listing waits for your approval.
- **Franchise Loan:** loan partners, EMI calculator and an eligibility form.
- **Resell Franchise:** buy or sell running outlets.
- **Property on Lease:** listings you can filter by state and city, plus a "list my property" form.
- **Earn Commission:** refer an investor, refer a property, or register as a channel partner.
- **Franchise models:** FOFO, FOCO, FOFO + Revenue Share and FOCO + Revenue Share. You can filter brands by model.
- **Master Franchise** (`/master-franchise`) and **Distributorship** (`/distributorship`): brands that offer these, with their own application forms. Each brand's offers are set in Admin → Brands → Opportunities.
- **Find Investor** (`/find-investor`): brands and businesses that want to raise money can ask to be matched with investors.
- **Invest in a Brand** (`/invest`): investors share their budget, preferred model and city to get a shortlist of brands.
- **Get Better Offer:** visitors can ask FranchiseDukan to negotiate a better deal with a brand, from the home page or any brand page.
- **Everyone can earn:** a home page section showing how each type of user earns on the platform.
- **Animated guide character:** the same transparent video as the old site (`public/videos/mascot.webm`). It plays in the home hero, on inner page headers and in the "Everyone can earn" section. Safari and iPhone can't play transparent WebM, so they show a gently moving still image instead. During each Vercel build, `scripts/fetch-assets.sh` copies the video in automatically. To make it permanent, upload your `franchise_transparent.webm` to the repo as `public/videos/mascot.webm`.
- Blog, About, Contact, Terms and Privacy pages.
- WhatsApp and call floating buttons, an "Enquire Now" side tab, a mobile bottom bar, and an auto pop-up enquiry form after 25 seconds.

**Lead tracking**
- Every form creates a lead with: type, name, phone, email, state, city, brand, budget, all extra form fields, UTM source, medium, campaign, term and content, gclid, fbclid, referrer, landing page, form page and device.
- The first marketing source a visitor came from is remembered, so a lead is credited to it even if the form is submitted later.
- Pipeline stages: new → contacted → interested → meeting → negotiation → converted / lost. Each lead also has a priority, an assignee, a follow-up date, notes and an activity log.
- **Divisions:** lead reports by state and by city. A *Division Manager* user only sees leads from their own states and cities.
- **Commissions:** partner referral commissions and brand success fees, each with pending, approved and paid status.
- CSV export, bulk actions, and duplicate-phone detection.

**Notifications**
- An email alert for each lead (any SMTP account: Gmail App Password, Hostinger, Zoho and so on).
- A WhatsApp alert for each lead through the official Meta WhatsApp Cloud API, using an approved template.
- An optional thank-you email or WhatsApp to the person who filled the form.
- A webhook that sends every lead to Zapier, Make, Google Sheets or a CRM.
- Test buttons and a notification log.

**Admin panel** (`/admin`): everything on the site is editable from here.
- Brands, reviews, properties, resale listings, categories, loan partners, testimonials, FAQs, blog posts and pages.
- Home page text, counters, pricing, logo, favicon, colours, contact details and social links.
- **SEO:** a meta title and description for each brand, post and page; default meta tags; Open Graph and Twitter cards; canonical links; JSON-LD (Organization, Product with AggregateRating, FAQPage, ItemList and BlogPosting); an automatic `sitemap.xml`; and an editable `robots.txt`.
- **Tracking:** fields for the GA4 ID, GTM ID, Meta Pixel ID, Google Search Console verification, Bing verification, and custom code for the head and body.
  - Form submits fire `generate_lead` (GA4 and dataLayer) and Pixel `Lead`.
  - WhatsApp and call clicks fire Pixel `Contact`.

## Run it locally

```bash
npm install
npm start          # http://localhost:3000   admin: http://localhost:3000/admin
```
Default admin login: `admin@franchisedukan.com` / `Admin@123`.
**Change it immediately** (Admin → Change Password), or set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before the first start.

Requires **Node.js 22.5 or newer** (it uses the built-in `node:sqlite`).

## Deploy (VPS such as Hostinger, DigitalOcean or AWS Lightsail)

```bash
# on the server
git clone <your repo> franchisedukan && cd franchisedukan    # or upload the zip
cp .env.example .env && nano .env      # set admin email/password
npm install --omit=dev
npm i -g pm2 && pm2 start ecosystem.config.js && pm2 save && pm2 startup
```
Then put Nginx in front of the app, proxying to `localhost:3000`, and add free SSL with `certbot --nginx -d franchisedukan.com -d www.franchisedukan.com`.

Render and Railway also work, but you must attach a **persistent disk** mounted at `/data`. Then set `DB_FILE=/data/franchisedukan.db` and keep uploads on the disk too. Without a persistent disk, your data is lost on every redeploy.

**Back up** these two folders regularly: `data/` (the database) and `public/uploads/` (uploaded images).

## Go-live checklist
1. Admin → Dashboard → **Remove sample data**. The sample brands, reviews, testimonials and listings are only for previewing the design.
2. Settings → General: check the phone, WhatsApp number, email and address.
3. Settings → SEO: set the Site URL to `https://www.franchisedukan.com`.
4. Settings → WhatsApp & Email: set up SMTP and the WhatsApp Cloud API, then press the test buttons.
5. Settings → Analytics & Pixel: add the GA4 or GTM ID, the Meta Pixel ID and the Search Console code. Then submit `/sitemap.xml` in Search Console.
6. Team & Managers: add a Division Manager for each state or city.
7. Old links such as `/en` and `/en/...` redirect automatically to the new pages.

## WhatsApp alert template (create it in Meta WhatsApp Manager)
Category: Utility. Body:
```
New lead on FranchiseDukan
Type: {{1}}
Name: {{2}}
Phone: {{3}}
Location: {{4}}
Details: {{5}}
```
Put the template name in Settings → WhatsApp & Email → "Approved template name".

## Vercel (demo / preview only)
The repo includes `api/index.js` and `vercel.json`, so it deploys to Vercel as-is. **On Vercel the database and uploads are stored in temporary storage**, so leads, admin edits and uploaded images reset whenever Vercel restarts the server. That makes Vercel fine for showing the design, but not for taking real leads. For production, use a VPS or Render with a persistent disk (see above), or move the data to a hosted database.
Set a `SESSION_SECRET` environment variable in Vercel so admin logins stay valid.

## Commission Partner Dashboard
- Admin → **Commission Partners**: add a partner (mobile/email + password), enable access, set special rates. Use "Send login on WhatsApp" to share the link.
- Admin → **Commission Categories**: Refer Investor and Refer Property on Lease — default % (or fixed ₹), what it's calculated on, and the text shown on the website.
- Partners log in at **/partner/login** to see their referrals, commission % and amount, payout status, monthly earnings, submit new referrals, and add UPI/bank details.
- Public referrals sent from a partner's mobile number are linked to that partner automatically.
- On a lead: link partner → enter deal value → commission % → amount auto-calculates → set Approved → Paid (or use "Mark paid" on the Commissions page).

## Data storage on Vercel (keeps data across restarts)
Vercel's servers start fresh regularly, so the site keeps its database and uploaded images in **private Vercel Blob storage**:
1. Vercel → project **franchisedukan** → **Storage** → **Create** → **Blob** → access **Private** → connect to this project (adds `BLOB_READ_WRITE_TOKEN`).
2. Redeploy. The first visit saves the database; after that every change is saved before the page responds and restored after any restart.
Without `BLOB_READ_WRITE_TOKEN` the site still works, but data resets when Vercel restarts it. See `lib/persist.js`.
