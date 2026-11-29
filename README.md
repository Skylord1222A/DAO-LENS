# DAO Lens

DAO Lens is an AI-powered Web3 governance and Telegram digest assistant for Even Realities G2 smart glasses. It was built for the **DoraHacks Heads Up Hackathon** under the **Messaging & News** track.

The assistant turns long DAO proposals and busy Telegram governance threads into concise three-card summaries, surfaces deadlines and meetings, and delivers the information through a 576×288 monochrome HUD and Even Hub Glasses Display.

## Features

- Gemini-powered proposal analysis with TL;DR, risk, and action cards.
- Telegram group message capture, on-demand group digests, alerts, and write-back.
- Snapshot GraphQL synchronization for active DAO proposals.
- Deadline and meeting radar with acknowledgment controls.
- Full raw proposal or Telegram transcript viewer.
- Voice Q&A through the Web Speech API.
- Feed and Radar modes with keyboard and Even Hub temple controls.
- Native `@evenrealities/even_hub_sdk` integration with a standard-browser fallback.

## Local setup

### Prerequisites

- Node.js and npm
- A Gemini API key
- Optional: a Telegram bot token for Telegram polling and write-back

### Install and configure

```bash
git clone https://github.com/Skylord1222A/DAO-LENS.git
cd DAO-LENS
npm install
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Open `.env` and replace the placeholder values:

```dotenv
GEMINI_API_KEY=your_gemini_api_key_here
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
PORT=3000
```

The Telegram token is optional. Leave it blank to run the WebView HUD without Telegram polling.

### Start the application

```bash
npm start
```

The server runs at `http://localhost:3000` by default.

### Open the Even Hub Simulator

In a separate terminal, run:

```bash
npx @evenrealities/evenhub-simulator http://localhost:3000
```

The HUD also works directly in a standard browser at `http://localhost:3000` when the native Even App bridge is unavailable.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Google Gemini API key used for proposal and Telegram digest analysis. |
| `TELEGRAM_BOT_TOKEN` | No | Telegram bot token used for polling, alerts, and message write-back. |
| `PORT` | No | HTTP server port. Defaults to `3000`. |

## Open-source libraries

DAO Lens uses the following pre-existing open-source libraries:

- `express` — HTTP server, REST API, and static file serving.
- `better-sqlite3` — Local SQLite persistence for proposals, Telegram messages, and events.
- `@google/genai` — Gemini structured proposal and digest generation.
- `node-telegram-bot-api` — Telegram Bot API polling, commands, and message delivery.
- `@evenrealities/even_hub_sdk` — Native Even Hub page creation, display updates, and glasses events.
- `dotenv` — Environment variable loading from `.env`.

## Security notes

Do not commit `.env`, API keys, Telegram tokens, or local database files. `.env.example` contains placeholders only and is safe to commit.
