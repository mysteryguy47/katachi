# Katachi

The shop for Katachi's 3D-printed lamps. Type a name on the home page and it
prints itself into a lamp.

Built with Next.js 16, Tailwind 4, Neon Postgres (Drizzle), Firebase sign-in,
Zoho Payments, Zoho CPaaS for email, and Vercel Blob. Pushing to `main`
deploys to Vercel.

## Running it

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run db:migrate           # brings the database up to date; safe to repeat
npm run dev
```

It runs with nothing filled in, too: the shop is empty and sign-in and
checkout say they aren't open yet.

## Where things are

| Folder | What's in it |
| --- | --- |
| `lib/form/` | How a name becomes a lamp: the shape, its size, how it's lit, and the files that print it (`print.ts`). One set of constants (`scene.ts`) feeds all three ways of drawing it. |
| `components/stage/` | The home page's scene: the live WebGL one, the still one for computers without the graphics for it, and the scroll story. |
| `lib/orders/` | Placing an order, taking the payment, moving it along, and its emails. |
| `lib/actions/` | What the admin can change. Every action checks it's the owner. |
| `scripts/` | Database changes, connecting Zoho Payments, and making the pictures in `public/`. |

## Making someone an admin

Add their address to `OWNER_EMAIL` on Vercel, with a comma after the one before,
and redeploy. They hear about new orders from then on, and can open `/admin` by
signing in with Google. Take the address out again, and both stop.

Someone who should have the admin without the emails signs in on the site with
Google once. Then, in Neon's SQL editor:

```sql
update users set is_admin = true where email = 'them@example.com';
```

An account with only a password can't open the admin, because anyone can type
someone else's address into a sign-up form.

## Orders and stock

Prices and stock are read from the database when someone pays, never from
their browser. A payment is recorded once, however many times we hear about it,
and takes its pieces out of stock in the same step. If two people buy the last
one in the same moment, stock shows below zero so you can see it.

## Payments

Shoppers pay on Zoho's own page. Whoever hears first then asks Zoho whether the
money arrived: the shopper coming back, Zoho's message to
`/api/payments/webhook`, or the owner opening the admin. Nothing else counts as
proof (`lib/orders/settle.ts`).

Whoever owns the Zoho Payments account connects it once:

1. At <https://api-console.zoho.in/add?client_type=ORG>, make a client with
   `https://katachi.blackmonkey.in` as its redirect address.
2. In Zoho Payments, under Settings → Developer Space → Webhooks, add one that
   writes to `https://katachi.blackmonkey.in/api/payments/webhook` about
   `payment.succeeded` and `refund.succeeded`.
3. Run `node scripts/zoho-keys.mjs`. It asks for the account's number, the
   client's ID and secret, and the webhook's own signing key, has Zoho make the
   refresh token, tries it, and copies all five settings to paste into Vercel.
4. Redeploy, then press "Try a payment" on the admin's first page.

## Printing someone's name

Admin → Names makes two files for any name: the shade, exactly as it's drawn
on the site, and a stand that holds the light from Bambu's LED Lamp Kit 001.
The page lists the four Bambu Studio settings the shade needs. Every shape
fits an A1 mini and prints without supports.

## The designers' files

The lamps are other designers' work. Their 3D files stay off this repository,
which is public, and never reach the browser.
