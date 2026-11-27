# ProjectHub contact / quote page

A static page (`index.html`, `styles.css`, `app.js`). No build step and nothing to install.

## Change prices, phone number or inbox
Everything you can edit is in the `CONFIG` block at the top of `app.js`: business name, the inbox email, the admin phone number, domain prices and add-on prices.

## How requests reach the inbox
Submissions are sent through [FormSubmit](https://formsubmit.co) to `kalavakurihemcharan@gmail.com`, with no account or API key.

**Do this once before going live:**
1. Host the page on a real website. FormSubmit does not accept requests from a file opened by double-clicking it.
2. Send one test request from the live page.
3. FormSubmit emails an **"Activate Form"** link to the inbox. Click it. Every request after that arrives as an email table (name, mobile, request type, domain, title, add-ons, total).
4. Optional: the activation email also gives you a random alias. Replace the email in `CONFIG.inboxEmail` with that alias so the real address isn't visible in the page source.

Until the form is activated, the page tells students to call or WhatsApp the admin instead, so no request is silently lost.

## Run locally
```
python -m http.server 5510
```
Then open http://localhost:5510.
