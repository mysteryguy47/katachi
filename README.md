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
| `components/stage/` | The home page's scene: the live WebGL one, the still one for browsers without it, and the scroll story. |
| `lib/orders/` | Placing an order, taking the payment, moving it along, and its emails. |
| `lib/actions/` | What the admin can change. Every action checks it's the owner. |
| `scripts/` | Database changes, and making the pictures in `public/`. |

## Making someone an admin

They sign in on the site with Google once. Then, in Neon's SQL editor:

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

`.env.example` says where each key comes from. The refresh token needs doing
once, by whoever owns the Zoho Payments account:

1. At <https://api-console.zoho.in/add?client_type=ORG>, make a client with
   `https://katachi.blackmonkey.in` as its redirect address. That gives you the
   client ID and secret.
2. Open this, with your own two numbers in it, and accept:
   `https://accounts.zoho.in/oauth/v2/org/auth?scope=ZohoPay.payments.CREATE,ZohoPay.payments.READ&client_id=CLIENT_ID&soid=zohopay.ACCOUNT_ID&response_type=code&redirect_uri=https://katachi.blackmonkey.in&access_type=offline`
3. You land on the site with `?code=` in the address. Within a minute, swap that
   code for the token:

   ```bash
   curl https://accounts.zoho.in/oauth/v2/token -d grant_type=authorization_code -d client_id=CLIENT_ID -d client_secret=CLIENT_SECRET -d redirect_uri=https://katachi.blackmonkey.in -d code=CODE
   ```

Then press "Try a payment" on the admin's first page.

## Printing someone's name

Admin → Names makes two files for any name: the shade, exactly as it's drawn
on the site, and a stand that holds the light from Bambu's LED Lamp Kit 001.
The page lists the four Bambu Studio settings the shade needs. Every shape
fits an A1 mini and prints without supports.

## Licensed designs

The lamps are other designers' work, sold under licence. Their 3D files stay
off this repository, which is public, and never reach the browser.
