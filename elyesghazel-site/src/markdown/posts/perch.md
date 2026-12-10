---
title: My agents weren't stuck. They were waiting for me.
date: 2026-12-10
summary: perch runs Claude Code, Codex and open source agents on a server you own and lights up the one that needs you, on your desktop, phone and terminal. Why I built it, and how I made its 47-second launch video in code.
tags: [perch, AI agents, Claude Code, Codex, self-hosted, Remotion]
cover: /perch-promo-poster.webp
---

> [!tldr] When I run several coding agents at once, the time I lose isn't the agents working. It's the one that asked me something an hour ago, in a tab I wasn't looking at. [perch](https://github.com/elyesghazel/perch) runs all of them on a server I own and lights up the one that needs me, on my desktop, my phone and in the terminal. I also made a 47-second launch video for it entirely in code, and the second half of this post is how.

<figure class="md-img"><video controls playsinline preload="none" poster="https://perch.elyesghazel.ch/assets/perch-promo-poster.webp" style="width:100%;height:auto;border:1px solid var(--rule)"><source src="https://perch.elyesghazel.ch/assets/perch-promo.mp4" type="video/mp4"><a href="https://perch.elyesghazel.ch">Watch the video on the perch page</a></video><figcaption class="md-caption">The launch video, 47 seconds. Sound on.</figcaption></figure>

## The agent that waited three days

While building perch I often had four to six agents going at once: Claude Code in one tab, Codex in another, a few more on the server over ssh. Most of them were fine. **The problem was the one that stopped.** An agent asks "can I run the tests?" and then waits, politely and silently, until I happen to open that tab again. Sometimes that took minutes. Sometimes it was the next morning.

That's the joke the video is built on: "Can I run the tests? Hello?" and then "It's been three days." The number is exaggerated. The pattern isn't.

Adding more agents doesn't help when you are the bottleneck. What helps is knowing **which one needs you right now**, wherever you are.

## What perch does

perch is a [daemon](https://en.wikipedia.org/wiki/Daemon_(computing)) on your own server that owns the agents. [Claude Code](https://code.claude.com/docs/en/overview), [Codex](https://github.com/openai/codex) and open source agents that speak [ACP](https://agentclientprotocol.com/) run side by side, each with its plan, tool calls, diff and cost.

- **One inbox.** When an agent asks for permission or asks a question, it lights up amber, lands in the inbox, and your phone gets a notification. Approve, deny or answer from wherever you are.
- **Same threads on every screen.** The desktop app, the phone (a [PWA](https://en.wikipedia.org/wiki/Progressive_web_app)) and the terminal client all attach to the same daemon. The terminal client works over ssh.
- **Close the laptop.** The agents run on the server, not on your laptop. They keep going when you close the lid, and you pick them up later from any device.

```gallery
/perch-phone-inbox.webp | The perch inbox on a phone, two agents asking to run a command | Approvals from the phone. Demo projects.
```

## How the video was made

I didn't want a screen recording with music under it. I wanted a short ad with a voice and a few jokes, and I wanted to build it the way I build everything else: **in code, in a folder, re-renderable** whenever the script changes.

```flow caption="One script in, four videos out"
flowchart LR
  a[Script] --> b[Voice] --> c[Word timestamps] --> d[Remotion scenes] --> e[Mix] --> f[4 formats]
```

**The script** is written like a founder talking, with a joke structure. A hook ("I had FIVE agents running yesterday. I noticed ONE of them."), an agent whispering angrily "Can I run the TESTS?", a sad "it's been three days", a dreamy "is this heaven?" when perch lights up the right agent, and a flat "Okay, anyway" to get back to business.

**The voice** is ElevenLabs v3, which takes [audio tags](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices#audio-tags) inline: `[angry whisper]`, `[sad]`, `[dreamy, thinking out loud]`, and CAPS on the words that need stress. It's the closest thing to directing a voice actor from a text file. It isn't perfect: the whispered "is this heaven?" came out about 7 dB quieter than the rest, so the mix raises it by 6 dB for that one line.

**The timing** comes from [faster-whisper](https://github.com/SYSTRAN/faster-whisper), run on the finished voice to get a start and end time for each of its 108 words. **Every animation is anchored to the word it belongs to**: "FIVE" slams in on "five", "ONE" turns amber on "one". When the voice changed, I ran the alignment again instead of re-timing anything by hand.

**The animation** is [Remotion](https://www.remotion.dev/), which renders React components into video frame by frame. The style is monochrome [kinetic typography](https://en.wikipedia.org/wiki/Kinetic_typography), with amber used only for "this needs you", plus real perch screenshots. It's about 1,300 lines of TSX and renders on my desktop PC at home, because my server doesn't have the memory for it.

**One set of scenes, four videos.** The scenes lay themselves out per aspect ratio, so the same code renders 16:9 for the landing page, 4:5 for LinkedIn and 9:16 for Reels. There are two voice reads: the main one is 47 seconds and ends on the logo, the social one is 50.5 seconds and ends on a call for beta testers. The second read has its own rhythm, so a time map built from the words both reads share moves every animation onto it.

**The sound** is ElevenLabs [sound effects](https://elevenlabs.io/docs/overview/capabilities/sound-effects) (a boom on "FIVE", a chime, a record scratch) over a [lo-fi](https://en.wikipedia.org/wiki/Lo-fi_music) music bed, with each file normalized to -14 [LUFS](https://en.wikipedia.org/wiki/LUFS), a common loudness target for online video.

## Don't switch the music, open it

The first version switched to a second, happier track at "So I built perch". It felt like a different video had started: **too harsh and too happy**.

What worked was keeping the same lo-fi bed for all 47 seconds. While the agent is left waiting, the bed is muffled by a [low-pass filter](https://en.wikipedia.org/wiki/Low-pass_filter), like music through a wall. On "So I built perch" the filter opens over 2 seconds and the bed comes up by 2.5 dB. Same song, it just stops being muffled. That did more for the moment of relief than the new track ever did.

The rule I took from it: **when the mood has to change, change the filter, not the song.**

## Try it

perch is MIT licensed and runs on Linux. It's two weeks old and still a pre-release, v0.3.0-rc.4:

```term title="install the pre-release"
$ curl -fsSL https://raw.githubusercontent.com/elyesghazel/perch/main/get.sh | PERCH_VERSION=v0.3.0-rc.4 sh
$ perch
# starts the daemon and attaches in this terminal
```

- Landing page: [perch.elyesghazel.ch](https://perch.elyesghazel.ch)
- Code and docs: [github.com/elyesghazel/perch](https://github.com/elyesghazel/perch)

It's early and rough in places. If you want to test it, [open an issue](https://github.com/elyesghazel/perch/issues) with what broke or what it should do. I read all of them.
