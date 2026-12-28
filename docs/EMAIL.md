# Email

Myneball sends two kinds of email, and both go out through [Resend](https://resend.com):

- **Account emails** from Supabase Auth: confirm your email, reset your password, change of email and sign-in links. Supabase hands them to Resend over SMTP. The templates are in [`supabase/emails/`](../supabase/emails/).
- **App emails** that Myneball sends itself. Today that's only the welcome email, sent once a parent's email is confirmed, by the [`welcome-email`](../supabase/functions/welcome-email/index.ts) Edge Function through Resend's API.

Without this setup Supabase uses its built-in mailer, which only sends to the project team's own addresses and a handful an hour. It's fine for testing, not for real parents.

## 1. Resend account and sending domain

1. Sign up at resend.com. The free plan covers 3,000 emails a month and 100 a day, which is plenty for now.
2. Under Domains, add `mail.myneball.com`, a subdomain used only for sending. A subdomain keeps the main domain's reputation apart from app mail. Pick the EU (Ireland) region.
3. Resend lists the DNS records to add at your domain's DNS provider: a TXT record for DKIM (`resend._domainkey`), and an MX and a TXT record for SPF on `send.mail`. Copy them exactly. Myneball's DNS is on Cloudflare: in the zone for myneball.com, enter only the part before `.myneball.com` as the name (for example `resend._domainkey.mail`), and leave the records as DNS only, not proxied. Resend may also offer to add them in Cloudflare for you.
4. Also add a DMARC record, so Gmail and Outlook trust the mail. One TXT record on `_dmarc.myneball.com`, starting gently:
   ```
   v=DMARC1; p=none; rua=mailto:you@example.com
   ```
   Once a few weeks of mail have gone out cleanly, change `p=none` to `p=quarantine`.
5. Click Verify in Resend. DNS can take from a few minutes to a few hours.
6. Under API Keys, create two keys with **Sending access** on that domain only: one called `supabase-smtp` and one called `welcome-email`. Two keys means either can be revoked without breaking the other. Resend only shows a key once, so paste it straight into the step that needs it. Never commit a key, and never put one in `index.html`.

## 2. Supabase account emails over Resend

In the Supabase dashboard, Authentication, Emails, SMTP Settings, turn on custom SMTP:

| Field | Value |
|---|---|
| Sender email | `hello@mail.myneball.com` (any address on the verified domain) |
| Sender name | `Myneball` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | the `supabase-smtp` API key |

Then in Authentication, Rate Limits, raise "emails sent per hour" from 30 to something like 100. Keep it under Resend's daily limit.

### Templates

In Authentication, Emails, Templates, paste each file's whole contents into the matching template and set its subject:

| Template | File | Subject |
|---|---|---|
| Confirm signup | [`confirm-signup.html`](../supabase/emails/confirm-signup.html) | Confirm your email for Myneball |
| Reset password | [`reset-password.html`](../supabase/emails/reset-password.html) | Reset your Myneball password |
| Change email address | [`change-email.html`](../supabase/emails/change-email.html) | Confirm your new email for Myneball |
| Magic link | [`magic-link.html`](../supabase/emails/magic-link.html) | Your Myneball sign-in link |

They use Supabase's own placeholders (`{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .Data.name }}`), so don't edit those parts. The wordmark at the top is served from [`email/wordmark.png`](../email/wordmark.png) on the live site, so leave that file where it is.

Test it: sign up in the app with an address you can read, then use "Forgot password". Both should arrive from Myneball, and Resend's Emails page lists each one with its delivery status.

## 3. The welcome email

1. Deploy the function:
   ```
   supabase functions deploy welcome-email --no-verify-jwt
   ```
2. Make a long random secret (for example `openssl rand -hex 32`) and set the function's secrets:
   ```
   supabase secrets set RESEND_API_KEY=re_... WELCOME_HOOK_SECRET=<the random value> \
     MAIL_FROM="Myneball <hello@mail.myneball.com>" MAIL_REPLY_TO=you@example.com
   ```
   `MAIL_REPLY_TO` is optional. When it's set, the email tells parents they can reply.
3. In the SQL editor, store the function's address and the same secret in the Vault:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/welcome-email', 'welcome_email_url');
   select vault.create_secret('<the random value>', 'welcome_email_secret');
   ```
4. Run [`supabase/welcome-email.sql`](../supabase/welcome-email.sql).

How it behaves:

- It goes out once per account, when the email is confirmed. Google and Apple sign-ups count as confirmed straight away.
- The function reads the address from Supabase Auth, not from the request, and only answers calls that carry the secret.
- A sent welcome is marked on the account (`welcome_sent_at` in app metadata), and Resend's idempotency key stops a retried call from sending twice.
- If Resend is down, sign-up still works. The welcome just isn't sent, and the function logs the error in Supabase, Edge Functions, welcome-email, Logs.
- To pause it, disable the two triggers (the lines are at the bottom of the SQL file).

## Adding another app email

Copy the welcome function's pattern: a function that takes a user id, reads the user with the service role key and posts to `https://api.resend.com/emails` with an `Idempotency-Key`. Reuse the same layout, and check the copy against [AVOID_AI_TELLS.md](AVOID_AI_TELLS.md). Anything that isn't about the account itself, such as tips or news, needs the parent's consent and an unsubscribe link first.
