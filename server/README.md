# The invite server

This small program helps players of [UNR\[AI\]L TOURNAMENT](https://silvertec-belgium.github.io/unrail-tournament/) to find each other. It does four things:

- It keeps the **list of public matches**.
- It shows a match **on your network** only to people with the same internet address, or with the same network code.
- It passes on the **invite and the reply** between a player and the host, so that nobody has to copy codes.
- It passes on **the match for players without a direct connection** to the host (the relay). The game does that by itself, only for those players.

All others talk straight to each other. Voices never go over this server.

**You don't need this to play.** The game comes with a standard server. Set up your own if you want to be independent of it, for example for a club.

## What it knows

| | |
|---|---|
| **About a match** | Its name, the name of the host, the mode, the arena, and how many players there are. Everybody can see that of a public match. Nobody can see it of a private match without the link. Of a match on a network, only people on that network can see it. |
| **About you** | Your internet address, as every website does. It keeps a scrambled form of the host's address while the match is open, and of somebody who types wrong codes. |
| **The code of a match, and a network code** | Only in a scrambled form, never in the list. |
| **A match over the relay** | Positions, shots and chat pass through. The server does not look at them and keeps nothing. |
| **Afterwards** | A match is deleted when it is over. There are no accounts and no history. |

There are no keys or passwords in these files, and the server needs none.

## Put it online

It runs on the free plan of [Cloudflare](https://dash.cloudflare.com/sign-up). You need an account there, but no domain name.

**From the browser**

1. Make a fork of this repository on GitHub.
2. Open **Workers & Pages** at Cloudflare, click **Create application**, **From Git repository** and **Connect GitHub**. Select your fork.
3. Fill in:
   - **Project name:** `unrail`
   - **Build command:** leave it empty
   - **Deploy command:** `npx wrangler deploy`
   - **Enable Preview builds:** off
   - **Path** (under the advanced settings): `/server`
4. Click **Deploy**.
5. Afterwards, go to **Settings**, **Build**, **Build watch paths** and set the include path to `server/*`. Then only a change to the server restarts it, not every change to the game.

**Or from your own computer**, with [Node.js](https://nodejs.org):

```sh
cd server
npm install
npx wrangler login
npx wrangler deploy
```

You get an address that ends in `.workers.dev`. Open it in your browser: it says that it is an invite server of the game.

Keep **Cloudflare Access** off for this program. Otherwise players have to log in at Cloudflare.

## Keep it up to date

Version 1.6 of the game added matches on your own network and the relay. A server from before that does not know them. For a match on your network the lobby then says so, and only the invite link works. Players without a direct connection can't join. Update your fork, and deploy again if that doesn't happen by itself. The matches in the list stay.

Version 1.7 passes messages between two players on the relay straight on. A server from before that still works, but then it goes by way of the host, with more delay. That older server also cuts the line of the host for a few seconds when the lobby changes during a match over the relay.

Version 1.8 added Domination, with goals up to 300 points. A server from before that still works, but the list of matches then shows a goal above 100 as 100.

Version 1.9 needs nothing new: a server from version 1.8 is fine.

## How much it can take

The free plan gives [100,000 requests a day](https://developers.cloudflare.com/durable-objects/platform/pricing/). We estimate that this is enough for about 10,000 visits of players a day. If it is used up, links and the list stop until the next day. Matches that are already going on simply continue, and players can still connect by hand.

The relay uses 15 messages a second for the host and 15 for each player on it. A shot, a hit or a death goes at once and adds a little: about 3% in Instagib, up to about 15% with rapid fire. [20 messages count as one request](https://developers.cloudflare.com/durable-objects/platform/pricing/), and what the server sends out is not counted, so it passes messages between players on the relay straight on. It stops at 80,000 requests a day, so that the list and the links keep working. That is about 13 hours of play with one player on the relay, or 2.6 to 2.9 hours with nine. The day starts at midnight UTC. On a paid plan you can set another number with the variable `RELAY_MOST`: messages a day, 1600000 by default.

There are limits for one visitor: 12 new matches and 60 visits a minute, and 10 public matches at the same time. Somebody who types 5 wrong codes has to wait, longer every time.

## For developers

- `worker.js` is the whole server. At the top stands what every address does.
- `Lobby` is one match, `List` is the list. Both are [Durable Objects](https://developers.cloudflare.com/durable-objects/) that sleep while nothing happens.
- `npm run dev` starts it on your own computer at `localhost:8787`.
