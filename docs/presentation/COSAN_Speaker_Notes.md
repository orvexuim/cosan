# COSAN — Speaker Notes

Fourteen slides. Each entry: what to say, then a transition.

## Slide 1 — Cover

**Say:** Open with the name. COSAN is a modern e-commerce platform for footwear: a refined storefront for customers and a professional console for the team running the store. Keep this slide up while you say the tagline.

**Transition:** Let us start with why COSAN exists.

## Slide 2 — The Vision

**Say:** Explain the idea: one platform behind both the shopping experience and store operations. The vision is coherence — customers see a calm, consistent store, and the team manages it without scattered tools. Avoid market claims; this is a design vision.

**Transition:** That vision only matters if the day-to-day is simple — here is the problem it targets.

## Slide 3 — The Problem

**Say:** These are design problems COSAN addresses, not proven market statistics. Keep it grounded: scattered product data, unclear stock, uneven shopping experience, limited performance visibility, and repetitive admin work.

**Transition:** COSAN answers those problems with one platform.

## Slide 4 — The Solution

**Say:** This slide shows how the pieces fit. The storefront and the admin console are two faces of the same platform. Everything runs through one secure API and one database, which is what keeps data consistent.

**Transition:** Now let us look at it from the customer side.

## Slide 5 — Customer Experience

**Say:** Walk the five steps. Emphasise clarity: each step is a real page in the app. Note the storefront image is a conceptual visual, not a live screenshot.

**Transition:** Products are the heart of the store — this is how they are managed.

## Slide 6 — Product Management

**Say:** Product management is end-to-end: create, edit, categorise, add variants and stock, and attach multiple images. Prices are in MAD. The list view supports search, filters and pagination.

**Transition:** This is the console the store team uses.

## Slide 7 — Admin Dashboard

**Say:** This is the centrepiece. Nine sections are implemented against the real backend. Store Settings is honestly marked as limited because there is no settings model yet. The overview uses live data: revenue, orders, customers, products, pending orders, a sales chart and best sellers.

**Transition:** Images are a critical part of a premium store.

## Slide 8 — Product Images

**Say:** Explain the pipeline: the browser sends files to our API, which validates type and real content, then uploads to Cloudinary with server-side keys. Only the resulting URL is stored. Be precise: this is implemented but not yet verified with real credentials.

**Transition:** These are the tools behind the experience.

## Slide 9 — Technology Stack

**Say:** Read the stack top to bottom. Emphasise the deliberate choice: vanilla frontend, a focused Express API, PostgreSQL with Prisma, Redis for rate limiting, Cloudinary for images, Jest and Supertest for testing. Do not list tools that are not actually used.

**Transition:** Let us see how a request moves through the system.

## Slide 10 — System Architecture

**Say:** Follow one request down the diagram. The frontend talks only to the API. The API authenticates, authorises and validates, then services read and write PostgreSQL, use Redis for rate limiting, and send images to Cloudinary. Each layer has one clear responsibility.

**Transition:** Security is treated as a requirement.

## Slide 11 — Security by Design

**Say:** Each control is implemented in the codebase. Be measured: we do not claim perfect security or any certification. The point is defence in depth, with the server always the authority.

**Transition:** Quality is proven, not assumed.

## Slide 12 — Testing & Quality

**Say:** State the verified numbers: 160 passed, 0 failed, 1 skipped. Explain the three test levels. Be transparent that live Cloudinary and payment-provider tests have not run.

**Transition:** Here is the honest state of the project today.

## Slide 13 — Current Status

**Say:** This is the trust slide. Three honest buckets: done and tested, needs configuration, and planned. Never imply the store is live. COD is the only enabled payment method today.

**Transition:** And here is the path to launch.

## Slide 14 — Roadmap & Conclusion

**Say:** Close with the roadmap: the admin dashboard and image work are nearly complete; then staging, integration testing, deployment and launch. End on the tagline. Invite questions.

---
Close by inviting questions. Do not claim the store is live, and never present mock or disabled payments as real.