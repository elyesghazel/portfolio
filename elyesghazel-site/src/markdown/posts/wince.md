---
title: AI can make videos but can't hear them, so I broke good audio on purpose
date: 2026-12-30
summary: My agents render whole videos and never hear them. wince is a small model that does, and it learned from good audio that was deliberately damaged.
tags: [AI agents, machine learning, audio, open source]
cover: /wince-social.png
---

> [!tldr] An AI can now make a video, but it can't tell that the music drowns the voice. I built **wince**, a small open model that listens to the finished file and says what sounds wrong, and when. It learned that from good audio that was **broken on purpose**.

My AI agents make videos for me. When one is done, the agent tells me it can't hear the result. So it can't know that the music covers the voice, or that a cut tripped the beat. **I was the ears**, every single time.

So I wanted to give them their own. This video breaks its own narrator three times, on purpose. The times on screen are what wince really answered for this file. Turn the sound on.

<figure class="md-video"><video controls playsinline preload="none" poster="/wince-poster.jpg" style="aspect-ratio:4/5;max-width:440px;margin:0 auto"><source src="/wince.mp4" type="video/mp4"><a href="https://github.com/elyesghazel/wince">wince on GitHub</a></video><figcaption class="md-caption">33 seconds. Music: "Private Eye" by Kevin MacLeod (incompetech.com), CC BY 4.0, cut and mixed.</figcaption></figure>

It hears three mistakes so far: a **buried voice**, a **harsh voice** (thin or piercing) and a **cut off the beat**.

## Teaching by breaking things

To learn mistakes, a model needs lots of examples with the exact time of each one. I don't know of a public pile of badly mixed audio with notes like that. So wince makes its own.

A script takes good music and good voices and **damages them**. It turns the voice down under the music, bends the tone with an [equalizer](https://en.wikipedia.org/wiki/Equalization_(audio)) until it hurts, or cuts the song so the beat slips. The script did the damage, so it knows what is wrong and when. New clips are made while the model trains, so it never gets the same one twice.

That sounds too easy, and it is. A model trained like this **likes to cheat**. It learns "somebody edited this" instead of "this sounds bad". Every video is edited, so that would be useless.

The fix is the part I find most interesting: every mistake gets a **harmless twin**. The twin is the same kind of edit, done well. It goes through the same processing, and the model is told it is fine.

```flow caption="How one piece of training data is made"
flowchart TD
  a[good music and good voices] --> b{"a script edits them"}
  b --> c["broken: the voice sinks under the music"]
  b --> d["harmless twin: same mix, voice stays on top"]
  c --> e["label: wrong, from here to there"]
  d --> f["label: fine"]
  e --> g[the model learns the difference]
  f --> g
```

For the cut, the broken one makes the beat slip. The twin skips or repeats whole [bars](https://en.wikipedia.org/wiki/Bar_(music)), with the same crossfade. Both are cuts. **Only one of them sounds wrong.** Spotting "a cut happened" gets the model nowhere, so it has to listen to what the cut did.

## Hearing a cut that is off the beat

The cuts were the hard one. A normal network caught only **3%** of them while hardly ever raising a false alarm.

Here is the idea that fixed it. Music with a beat repeats itself. A moment sounds a lot like the moment one beat later, and two beats later. So for every point in the file, wince compares sounds that lie a certain time apart.

First it does that with both sounds before the point, or both after it. That shows how long a beat is. Then it does it across the point, one before and one after. If the beat carries on, the peaks line up. After a bad cut they have **moved by exactly the slip**.

![Two charts of similarity over time, one for a cut on the beat where the peaks line up, one for a cut off the beat where they are shifted](/wince-seam.svg "Peaks that line up are fine. Peaks that moved are a bad cut.")

With this part added, the same training time took the score for telling a bad cut from none from 0.67 to 0.93, where 1.0 is perfect and 0.5 is guessing.

It has a blind spot, and I only saw it while we were making the video. In that song, a cut of **exactly half a beat** is not caught. It lands on a note that is there anyway. wince scored it 0.14 at most, and 0.99 for a cut of 0.7 beats.

## What went wrong first

The first version complained **144 times** about 26 minutes of finished videos. Those videos were not broken on purpose. One reason: its training voices were audiobooks, which sound dull, so it called ordinary bright video voices harsh.

The third version complained **20 times** about the same videos, all in 7 of the 24. Nobody has checked those by ear yet. On 18 new videos, kept aside until the end, it reported nothing.

## How good is it

The test used 3,000 clips made from songs and voices wince never trained on. "Existing tools" is a script that combines a few known ones (voice separation, speech detection, a beat tracker and a brightness measurement), tested on 1,000 of the clips. It only had to say whether something was wrong, wince also had to say roughly when.

| | wince | existing tools |
|---|---|---|
| buried voice caught | **99.4%** | 3.2% |
| harsh voice caught | **98.0%** | 49.7% |
| cut off the beat caught | **80.3%** | 27.5% |
| good clips flagged by mistake | **4.1%** | 6.7% |

The catch: these clips were **broken by the same program** that made the training clips. That is the easy test. Real mistakes can sound different. And "nothing wrong heard" does not mean your mix is good, only that it found none of its three.

Other people work on this too. If wince is not what you need, the README [lists similar projects](https://github.com/elyesghazel/wince#related).

## Who did what

**Me:** the idea, the decision to train our own model, and which three mistakes it should hear.

**Claude:** most of the code, and the training, on my gaming PC with an [RTX 3060](https://en.wikipedia.org/wiki/GeForce_RTX_30_series). That took about four hours in three rounds, mostly while I was asleep. It also made the video.

## Try it

wince is free, MIT licensed and runs on a normal CPU. Nothing gets uploaded.

```term title="any audio or video file"
$ uvx wince video.mp4
```

To give [Claude Code](https://code.claude.com/docs/en/overview) ears:

```term title="add it as an MCP server"
$ claude mcp add wince -- uvx --from "wince[mcp]" wince mcp
```

The code and the weights are at **[github.com/elyesghazel/wince](https://github.com/elyesghazel/wince)**.

What helps me most: **tell me where it was wrong**. The time in the file and what you hear there, a missed mistake or a false alarm. There is an [issue form for exactly that](https://github.com/elyesghazel/wince/issues/new?template=wrong-answer.yml).
