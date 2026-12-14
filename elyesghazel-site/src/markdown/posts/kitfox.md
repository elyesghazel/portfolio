---
title: My agent kept taking photos of web pages, so I gave it text instead
date: 2026-12-14
summary: Letting an AI agent drive my browser worked, but every step cost a screenshot and about 1,200 tokens. I built kitfox, a small Rust tool that hands the agent a text snapshot instead, and measured what that saves and where it doesn't.
tags: [AI agents, Rust, Firefox, open source]
cover: /kitfox-social.png
---

> [!tldr] I asked an agent to play a browser game on my laptop and it was painfully slow: every move was a screenshot, and every screenshot cost about **1,200 tokens** and a second or two. So I built **kitfox**, an open-source Rust CLI that gives the agent a short text snapshot of the page instead. On a game board that is **94% fewer tokens**, on a long article it is 43%, and on a dense page in a single viewport it is no better than a picture.

It started with a stupid request. I had a daily trivia game open in my browser and said to my agent: "play a bit on my laptop". It did. It also took forever.

The loop was the usual one for [computer use](https://en.wikipedia.org/wiki/Computer_use): take a screenshot, read it, decide, move the mouse, take another screenshot. Each turn was **a full image sent to the model**, even when the only thing that changed was one number in the corner. I watched it spend more time looking than playing.

I asked myself the obvious question: **why is it reading pixels of a page that is already text?** A browser knows what is a button, what is a field and what it is called. The page is a tree, not a photo.

## What I wanted

Three things:

- **Read the page as text.** A short list of what is on screen and what can be clicked, with a stable name for each element.
- **Use the browser I already have.** I use [Zen](https://zen-browser.app/), which is Firefox underneath, so I did not want to install another browser just for the agent.
- **See what the agent is doing.** If something else drives my browser, I want to watch it, not wonder what it is up to.

Firefox can be driven over [WebDriver BiDi](https://w3c.github.io/webdriver-bidi/), a standard protocol that is built in and needs no extension and no Selenium. So I wrote a small client for it in Rust. That is **kitfox**.

## What the agent sees

Instead of a picture, `kitfox snap` prints the page as a few lines. Every interactive thing gets a ref like `@e3`, and the agent says `kitfox click @e3` or `kitfox type @e2 "Elyes"`.

```term title="a small order form"
$ kitfox snap
[@e1 heading "Order a cheese fondue"]
[@e2 textbox "Name" placeholder="Your name" [required]]
[@e3 textbox "Email" (email)]
[@e4 textbox "Password" (password)]
[@e5 combobox "Cheese" = "Gruyere" {Gruyere|Vacherin|Raclette}]
[@e6 button "Order"]
$ kitfox type @e2 "Elyes"
$ kitfox click @e6
```

Password values are never printed. Hidden elements are skipped. That is what makes it short.

## The numbers

I measured it on my own laptop (an old i5-8250U, Zen 1.25.1b, a 1280x720 window), median of 10 runs. A screenshot of that size costs about 1,229 tokens for the model. Both columns are my estimates, not the provider's bill: images by the published width x height formula, text at about 3.2 characters per token.

```bars title="Tokens to read the current state"
Screenshot | 1280x720 image, any page | 1229 | 1,229
Order form | kitfox snap | 158 | 158 | *
2048 board | kitfox snap | 72 | 72 | *
```

```stats
94% | fewer tokens on a game board
~4x | faster page read (5 ms vs 19 ms)
43% | fewer on a full Wikipedia article
~0% | on a dense page in one viewport
```

That last line matters, so here is the honest version. **A screenshot costs the same no matter what is on it. Text costs what is on the page.** A small page, a form or a game is where text wins by a lot. A dense Wikipedia page that fills the whole viewport comes out the same (about 1,233 tokens as text against 1,229 as an image). The one case where it still wins is when you want the *whole* article: all of it as text is about 30,000 tokens, while reading the same page as screenshots takes 43 of them, about 52,800 tokens.

So I would not tell you "screenshots are dead". They are the right tool when the layout is the point. Text is the right tool when you want to act on the page.

## Watching it work

A tool that only prints text would be boring to demo and a bit unsettling to run on your own browser. So kitfox draws a **second cursor** into the page: a ring where it clicks, a small caption of the current action, a glow while it works. It is a closed shadow root that ignores pointer events, so it never gets in the way of the page.

![The agent cursor over a page](/kitfox-agent-cursor.jpg "The agent's cursor and caption, drawn inside the page")

It can also record the session as video. The clip below is the agent playing [2048](https://play2048.co/) on my laptop with nothing but snapshots and key presses.

![kitfox playing 2048](/kitfox-2048-demo.gif "2048, played over text snapshots")

## A safe profile by default

Pointing an agent at your real browser profile means it can see your logged-in sessions, so I did not make that the default. kitfox starts a **separate agent profile** and only touches your own with an explicit `--profile`. It works with Firefox, Zen, LibreWolf and Floorp. There is also an MCP mode if you would rather plug it into an agent as tools than call a CLI.

## What I got wrong on the way

- **Zen opened a "Little Zen" popup window** whenever I started it with a URL on the command line. The fix was to launch with no URL and navigate over the protocol afterwards.
- **Firefox allows only one BiDi session.** Two scripts at once and the second one fails. kitfox runs a small daemon that owns the session so several commands can share it.
- **Why Rust.** I wanted one static binary with no Node or Python install, so an agent setup is a single file you drop on your path. It also keeps a snapshot at a few milliseconds.

## Is this new?

No, and it would be silly to claim that. [agent-browser](https://github.com/vercel-labs/agent-browser) from Vercel is a well-known tool with the same snapshot-and-refs idea. Mozilla has a Firefox MCP server, and there are a few smaller projects. What kitfox adds is a **native Firefox-family backend with no extra runtime, the visible agent cursor and a safe default profile**. If you live in Chrome, one of the others is probably the better pick today. A Chrome backend is something I might add later.

## Try it

It is MIT licensed and on GitHub: **[github.com/elyesghazel/kitfox](https://github.com/elyesghazel/kitfox)**. The README has install steps, every command and the full benchmark with how I measured it. If you try it on a site where it falls over, an issue with the URL is the most useful thing you can send me.
