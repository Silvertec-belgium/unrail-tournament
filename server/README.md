# The invite server

This small program helps players of [UNR\[AI\]L TOURNAMENT](https://silvertec-belgium.github.io/unrail-tournament/) to find each other. It does three things:

- It keeps the **list of public matches**.
- It shows a match **on your network** only to people with the same internet address, or with the same network code.
- It passes on the **invite and the reply** between a player and the host, so that nobody has to copy codes.

After that, the computers of the players talk straight to each other. The match, the voices and the chat never go over this server.

**You don't need this to play.** The game comes with a standard server. Set up your own if you want to be independent of it, for example for a club.

## What it knows

| | |
|---|---|
| **About a match** | Its name, the name of the host, the mode, the arena, and how many players there are. Everybody can see that of a public match. Nobody can see it of a private match without the link. Of a match on a network, only people on that network can see it. |
| **About you** | Your internet address, as every website does. It keeps a scrambled form of the host's address while the match is open, and of somebody who types wrong codes. |
| **The code of a match, and a network code** | Only in a scrambled form, never in the list. |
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

Version 1.6 of the game added matches on your own network. A server from before that does not know them: the lobby then says so, and only the invite link works. Update your fork, and deploy again if that doesn't happen by itself. The matches in the list stay.

## How much it can take

The free plan gives [100,000 requests a day](https://developers.cloudflare.com/durable-objects/platform/pricing/). We estimate that this is enough for about 10,000 visits of players a day. If it is used up, links and the list stop until the next day. Matches that are already going on simply continue, and players can still connect by hand.

There are limits for one visitor: 12 new matches and 60 visits a minute, and 10 public matches at the same time. Somebody who types 5 wrong codes has to wait, longer every time.

## For developers

- `worker.js` is the whole server. At the top stands what every address does.
- `Lobby` is one match, `List` is the list. Both are [Durable Objects](https://developers.cloudflare.com/durable-objects/) that sleep while nothing happens.
- `npm run dev` starts it on your own computer at `localhost:8787`.
