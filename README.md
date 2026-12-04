# Morrow Store

A small, responsive Indian storefront built with Node.js and browser-native HTML, CSS, and JavaScript. It includes INR pricing, delivery across India, a product catalog, category filters, search, sorting, a shopping bag, and a demo checkout with Indian address and PIN-code validation.

## Run locally

1. Install Node.js 18 or newer.
2. From this folder, run `npm start`.
3. Open [http://localhost:3000](http://localhost:3000).

Set the `PORT` environment variable to use a different port.

## Demo checkout

Orders are validated by the Node.js server, including product IDs, quantities, and prices. Checkout returns a confirmation, but it does not collect payment or save orders between server restarts. Newsletter sign-ups are also demo-only and are not saved. Product photos and fonts load from external image and font services.
