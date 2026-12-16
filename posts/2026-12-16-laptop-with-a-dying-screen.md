---
title: My laptop's screen was dying, so I made it a server
date: 2026-12-16
description: How an old IdeaPad became a headless Arch Linux node that serves a website, stores files, and never opens a port on my router.
icon: server
---

My Lenovo IdeaPad 3 still worked fine. The display did not. It flickered, then it stopped being something I could trust for a full day of work.

Retiring it felt like a waste. It has an Intel Core i3-10110U, 8 GiB of RAM, and a 233 GiB SSD, which is plenty for a small server. So I closed the lid, installed Arch Linux, and gave it a new job.

Today it does four things:

- Serves a public documentation website about itself
- Stores files I can open from my Mac, my phone, or Windows
- Lets me log in from anywhere over SSH
- Gives me a backup shell in the browser when I am away from my own devices

None of it needs a single port forwarded on my home router. That was the rule I cared about most.

## Two front doors

The first idea that made everything click was splitting the traffic into separate paths, each with one job.

| Path | Who uses it | How it gets in |
|---|---|---|
| Public website | Anyone | Cloudflare edge, then an outbound tunnel to the laptop |
| Admin and storage | Only my own devices | Tailscale, then SSH or Samba |
| Deployments | GitHub Actions | Joins Tailscale for one job, then SSH |
| Emergency shell | Me, from any browser | Cloudflare Access, then the same tunnel |

The laptop never waits for incoming connections from the internet. The `cloudflared` container opens a connection outward to Cloudflare, and visitors reach the website through that. My own devices talk to it over Tailscale, which is a private WireGuard network between machines I own.

If you scanned my home IP, you would find nothing listening.

## What runs where

I kept the line between Docker and the host very clear. Docker Compose runs exactly two containers:

- `arch-server-docs`, an Nginx container serving the compiled React site
- `cloudflared`, the tunnel connector

Everything else is a normal systemd service on the host: OpenSSH, Tailscale, Samba, and NetworkManager. Keeping them out of Docker means I can debug them with ordinary Linux tools, and a broken container can never take away my way back in.

Both containers have `restart: unless-stopped` and `no-new-privileges`. The web container also has a memory limit and a CPU limit, because this is still a laptop with 8 GiB of RAM.

## Deploying without a stored key

I wanted to push to GitHub and have the site update on its own. The obvious way is to paste a Tailscale auth key into GitHub secrets. I did not like that, because a long-lived key sitting in a secret is a key that can leak.

Instead, the workflow does this:

1. GitHub gives the job a short-lived identity token.
2. Tailscale checks that the token really comes from my repository and admits the runner as a temporary `tag:ci` machine.
3. The runner connects to the laptop over SSH, on that private network.
4. It updates the repository and asks Docker Compose to rebuild only what changed.

The `tag:ci` machine is only allowed to reach port 22 on the server. When the job ends, it disappears from the network. Runs also queue instead of cancelling each other, so two quick pushes never fight over a half-finished deploy.

## The desktop that sleeps

I still like using this machine as a normal Hyprland desktop sometimes. But a desktop session on a headless server wastes memory, around 500 MB in my case.

So my `.zprofile` checks the display connectors. If no HDMI cable is plugged in, the desktop stays off. When I plug in a monitor, Hyprland starts. When I unplug it, the session ends and the memory comes back.

It is a small trick, but it is my favourite part of the setup. The server is a server until I want it to be a laptop again.

## Keeping the lid closed

A headless laptop has some odd problems. The first one was that closing the lid suspended the whole machine, which is exactly what you do not want from a server. I changed the lid-close behaviour so the broken display can stay shut forever.

After an ordinary reboot, systemd starts the host services and Docker brings the two containers back. After a total power cut, it still needs power and a normal boot. I wrote that limit down instead of pretending it does not exist.

## What I would tell someone starting

- **Do not forward ports if you do not have to.** A tunnel and a private network cover almost everything a home server needs.
- **Keep your way in outside Docker.** If SSH lives in a container, one bad compose file can lock you out.
- **Never share your own keys or logins.** Give each person their own identity so you can remove them later without changing yours.
- **Write the limits down.** My README says what is not in the repository and what I have not verified. Future me reads it more than anyone else.

The whole project, including the website it serves, is on [GitHub](https://github.com/tanmayhutt/arch-server), and the live docs are at [arch-server.tanmaytiwari.me](https://arch-server.tanmaytiwari.me).

Next I want to connect it to some ESP8266 experiments around the house. That is a post for another day.
