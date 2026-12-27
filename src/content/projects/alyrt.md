---
title: Alyrt
description: A household maintenance and alert manager. Track recurring services and renewals, get email and push reminders, and keep documents safe and shared.
date: 2026-12-24
lastmod: 2026-12-24
tags:
  - web app
  - vibe coding
  - product
categories:
  - Projects
cover: /projects/alyrt/alyrt-landing.webp
accent: peach
status: Live
kind: Web app · Vibe coding
stack:
  - Next.js
  - Installable web app
  - AI-assisted coding
links:
  - label: Open Alyrt
    href: https://alyrt.hemendra.in
---

Most households run on a quiet system of reminders that live in people's heads. The car is due for a service. The air conditioner needs maintenance before summer. The insurance renews next month, and nobody is sure which month. When it works, nobody notices. When it doesn't, you pay a penalty, lose a warranty or discover that the one person who remembered everything is away.

Alyrt is my attempt to move that system out of people's heads. The tagline is *"Out of sight. Never out of mind."* You create an alert once, and it keeps coming back at the right time until the job is done.

![The Alyrt landing page: a shield logo, the headline "Every home task, always on time", and four feature chips](/projects/alyrt/alyrt-landing.webp)

*The Alyrt landing page at [alyrt.hemendra.in](https://alyrt.hemendra.in).*

## What it does
Three ideas sit at the centre: an alert, the history of what was done about it, and the household that shares both.

- **Smart reminders.** Email and push notifications arrive days before something is due, so you are never caught off guard. Recurring services and renewals come back on their own schedule.
- **Service history.** Every service event is logged with its date, cost and provider, with receipts and photos attached. Over time that becomes a paper trail: what was done to the car, who did it, and what it cost.
- **Document store.** Warranties, policies and receipts live in a secure place next to the alert they belong to, instead of in an email search you will run at the worst possible moment.
- **Household sharing.** Invite family members, assign tasks to the right person, and stay in sync. The point is that responsibility is visible: it is clear who owns what.

## How it's built
Alyrt is a web app built with Next.js. It ships with a web app manifest, so on a phone it can be installed to the home screen and opened like any other app, which suits something you check in short moments. It is also a vibe-coding project: I describe what I want, work through the result with an AI coding assistant, and iterate until it behaves.

Building a product end to end with an AI assistant is also a good way to learn, first-hand, what these tools are strong at and where they need a firm hand. My day job is leading a team that delivers enterprise Salesforce and GenAI solutions, where the work is design, review and delivery, and that habit carries over.

## Ground rules for building with an AI assistant
Three rules I'd give anyone starting a project like this:

1. **Know the product before you prompt.** The assistant will happily build the wrong thing, quickly. Decide what an alert is, what a household is and who is allowed to do what, and write it down. A clear idea matters more than ever.
2. **Read what it wrote.** Working code and correct code are different things, especially around permissions, notifications and anything that touches other people's data. Review isn't optional, and it is the same discipline you'd expect of any team.
3. **Ship small.** Reminders, history, documents and sharing working end to end, even roughly, teaches far more than polishing any one of them.

## Try it
Alyrt is live at [alyrt.hemendra.in](https://alyrt.hemendra.in), with a free sign-up. It is a young product, so if something is confusing, missing or broken, I'd really like to hear about it: [say hi](mailto:hemendra.rajawat@outlook.com).
