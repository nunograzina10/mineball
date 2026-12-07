# Terms and Privacy Notice: what's left before launch

`terms.html` and `privacy.html` are drafts written from what the code does today. They carry a "Draft, not yet reviewed by a lawyer" note at the top. Remove that note only once a lawyer has signed them off.

## Fill in

Every gap is shown in `[dashed brackets]` on the pages. Search the files for `class="ph"` to find them all.

| Where | What |
|---|---|
| `index.html`, `LEGAL` (next to `MB_CONFIG`) | Company name and contact email, shown in the site footer |
| Both pages | Company name, registered address, NIF, contact email, "Last updated" date |
| `terms.html` section 1 | Commercial registry number, if the company has one |
| `terms.html` section 4 | Whether the prices include VAT |
| `terms.html` sections 5 and 14 | Notice period for price changes and term changes (30 days is a placeholder) |
| `terms.html` section 6 | Refund rule when someone withdraws within 14 days: full, or proportional to days used |
| `terms.html` section 10 | What happens if a paid feature is removed mid-period |
| `terms.html` section 13 | The consumer arbitration centre (ADR body) you're registered with, and its website |
| `privacy.html` section 1 | Data Protection Officer, if you appoint one |
| `privacy.html` section 6 | Transfer mechanism for each US provider (check their DPAs) |
| `privacy.html` section 7 | How long database backups keep deleted data, and how long support emails are kept. Tax records are set to 10 years: confirm with your accountant |

## Questions for the lawyer

1. **Portuguese versions.** Consumer-facing terms in Portugal are generally expected in Portuguese. Do we need `termos.html` and `privacidade.html` before launch?
2. **Legal basis for players' data.** The draft treats it as performing the contract with the parent, who adds each player and confirms they are the parent or guardian. Is that enough, or should we ask for separate parental consent (GDPR Article 8, age 13 in Portugal under Law 58/2019)? Does the session "how it felt" rating need any special treatment?
3. **14-day withdrawal.** Stripe Payment Links don't ask the buyer to request an immediate start and acknowledge the withdrawal rules. Do we need that on our Season Ticket screen before checkout?
4. **Deleting the account vs. the subscription.** Today, "Delete account and all data" removes the Supabase account but does not cancel the Stripe subscription. Should deleting cancel it automatically? (Code change if yes.)
5. **Cookies.** The draft says only strictly necessary local storage is used, so no banner. Confirm.
6. **Google Fonts and jsDelivr.** Both receive the visitor's IP address. Some EU courts have objected to loading Google Fonts from Google. Self-hosting the two Barlow fonts and the Supabase library would remove both from the notice. Recommended either way.
7. **Parent PIN.** It's stored as plain digits inside the family data (protected by row-level security). Fine for a 4-digit kid lock, but worth a mention to the lawyer.

## Also needed outside the pages

- A data processing agreement in place with Supabase and Stripe (both offer standard ones).
- A record of processing activities (GDPR Article 30), kept internally.
- The Livro de Reclamações Eletrónico registration for the company, since the footer links to it.
- Turn on the Stripe customer portal with cancellation set to "at end of billing period" so it matches section 5 of the terms.
