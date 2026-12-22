---
title: my root ssd died. here is how i get a dead machine back now
date: 2026-12-22
summary: the disk with my arch system failed mid-session. what the logs said, what i could save, and the two things i built so the next time is boring.
tags: [linux, arch, self-hosting, backups, AI agents]
cover: /dead-ssd-cover.jpg
---

*cover illustration: gemini*

> [!tldr] on 2026-12-16 the ssd with my arch install died. i had **no backup of that pc**. afterwards i built a one-line rescue that puts a blank machine on my network so my server can take over, and i set up the automatic backup that was missing. **the rescue gives access, not data.**

## the evening

it did not start with a bang. i was working with an agent on my pc, and at 20:24 it told me **something more urgent had come up**: `sleep` crashed and `uptime` returned an i/o error. the root filesystem had switched itself to **read-only**. a second agent, running tests on the same pc, reported 52 [ext4](https://en.wikipedia.org/wiki/Ext4) errors in under a minute.

the first thing that got saved was saved by the agent: **while the files were still readable**, it copied a project that lived on that pc, plus its config, to my server.

```flow caption="2026-12-16, one evening (local time)"
flowchart TD
  a[20:24 - sleep and uptime fail, root is read-only] --> b[21:54 - bios: SMART failure predicted]
  b --> c[22:01 - read errors, stop the fsck]
  c --> d[22:13 - copy /etc off the disk]
  d --> e[22:20 - the ssd drops off the bus]
  e --> f[22:26 - superblock unreadable. done.]
```

the next boot stopped at the bios:

```term title="bios"
SMART Failure Predicted on SATA6G_2 : Intenso  SSD  Sata  III
WARNING: Please back-up your data and replace your hard disk drive.
A failure may be imminent and cause unpredictable fail.
```

past that, arch dropped me into an emergency shell:

```term title="boot"
/dev/sda2: UNEXPECTED INCONSISTENCY; RUN fsck MANUALLY.
********** FILESYSTEM CHECK FAILED **********
```

**no network in there, so no agent could get in.** we did it the slow way: the agent wrote the commands, i typed them, i sent photos of the screen back. a read-only `e2fsck -n` first. then the kernel said this:

```term title="dmesg"
ata2.00: failed command: READ FPDMA QUEUED
I/O error, dev sda, sector 90621264 op 0x0:(READ)
```

that changed the plan. it was not just a broken filesystem, the drive could **no longer read its own sectors**. **every extra read was a risk, so no repair.** mount it with `-o ro,noload`, copy only what cannot be reinstalled, small and valuable first.

```term title="copying /etc"
$ cp -a /old/etc /m/intenso-backup/ 2>/m/intenso-backup/err-etc.txt
ata2.00: error: { UNC }
...
ata2: softreset failed (device not ready)
ata2: reset failed, giving up
```

a cold boot brought the drive back **for a moment**. then:

```term title="the end"
$ mount -o ro,noload /dev/sda2 /old
I/O error, dev sda, sector 249825272 op 0x0:(READ)
EXT4-fs (sda2): failed to initialize system zone (-5)
mount: /old: can't read superblock on /dev/sda2.
```

## what survived

- **my home directory.** it was on a second drive. **that was the big one.**
- **most of `/etc`:** 188 entries, with 99 errors in the log.
- **not** wifi credentials, tailscale state, secure boot keys or my scripts in `/usr/local`. all annoying, all replaceable.

i ordered a new nvme that night. two days later i put it in, and an agent rebuilt arch on it over ssh. the way in was improvised: windows still booted from another drive, so the agent could prepare an arch usb stick through it, with its ssh key on it.

the same day it copied an old data disk with a badly damaged filesystem: **18,341 files, 157 GB, no read errors**. at that moment there was no backup of any of it.

## access first: one line on a blank machine

**the hard part of a dead machine is the first five minutes**: no config, no keys, nothing that can reach it. so my idea was a tiny script that runs on a bare rootfs or the arch iso, does nothing but join my [tailscale network](https://tailscale.com/kb/1151/what-is-tailscale), and lets my server take over from there. it did **not** exist on the 16th. i built it afterwards, on the 22nd.

```term title="on any linux with network, e.g. the arch iso"
curl -fsSL https://s.elyesghazel.ch/rescue | bash
```

```flow caption="rescue.sh: a blank machine to a machine my server can work on"
flowchart TD
  a[boot the arch iso] --> b[run the one line]
  b --> c["fetch tailscale, verify the checksum"]
  c --> d{"i approve the login link"}
  d --> e["allow one ssh key, from the tailnet only"]
  e --> f["server connects, an agent installs"]
```

**nothing joins until i approve it**, and the key only works from inside my tailnet. the script is in my [dots repo](https://github.com/elyesghazel/dots).

> [!warn] as written, it lets **my** key in. if you want to use it, set your own: `curl -fsSL https://s.elyesghazel.ch/rescue | RESCUE_KEY="ssh-ed25519 AAAA..." bash`. and read a script before you pipe it into a root shell.

### tested, and not tested

an agent ran it end to end in a throwaway vm, booted from the official arch iso. **my part was one click** on the login link.

- rescue script ran, the vm joined, my server got in over ssh
- arch installed to the empty virtual disk (a minimal install)
- rebooted without the iso: still reachable
- my private dotfiles copied over and linked: 72 links

**not tested:** real hardware, uefi (the vm booted in bios mode), wifi and the full package lists.

## then data: the backup that was missing

this is the honest part. **a rescue script brings back zero files.** when i checked on the 22nd, the pc had **no restic, no timer, nothing**.

so i had it built the same night, and **it did not count until files came back out**.

```flow caption="the daily backup run"
flowchart TD
  a["13:00 - server starts the job"] --> b["wake the pc over the network"]
  b --> c{"linux came up?"}
  c -- no --> n["skip and notify me"]
  c -- yes --> d["restic: linux home and configs"]
  d --> e["restic: windows user folders, mounted read-only"]
  e --> f["encrypted repo in cloud storage"]
  f --> g{"did the job wake it, and is nobody using it?"}
  g -- yes --> h[power off]
  g -- no --> i[leave it on]
```

- **one [restic](https://restic.net/) repo, two tags:** `linux` and `windows`, so i can restore one without digging through the other.
- **windows without booting windows:** linux mounts that partition strictly read-only.
- **no games, models, caches or build output.** things i can download again do not need a backup.
- **the restic password goes into my password manager**, not only onto the pc it protects.
- **it tells me when it fails**, or when nothing succeeded for seven days.

### what the first night looked like

- the pc could not be woken at first: **the network cable had no link**. a backup that needs wifi cannot switch a machine on.
- my cloud storage threw errors for a moment and **the first big upload failed**. restic reuses what was already uploaded, so a restart finished it.
- the first "wake, back up, power off" run did everything except **power off**. the guard thought someone was using the pc. fixed.

then the test that matters: **restoring from my server, without the pc**. linux and rescued files matched their checksums, and a windows picture came back intact. it was a sample of files, not a full restore of a dead machine.

## who did what

i run a lot of my setup with ai agents, and i would rather say it than imply i typed all this.

**me:** the doomsday questions (what if the pc is dead or corrupted, can i get everything back? why is nothing backing it up?), the idea for the rescue script, what gets built and what stays out, the hardware, and the typing in that emergency shell.

**agents:** noticing the failure, reading my photos, the reinstall, most of the code, the vm test.

the thing i am actually building is not a script. it is a setup where "my pc is dead" has a short list of steps for me, and everything after them **can be handed to an agent without giving it more than it needs**.

if you take one thing from this: **check today whether your pc has a backup.** mine did not.
