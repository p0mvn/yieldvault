# YieldVault Frontend

A Next.js frontend for interacting with the YieldVault Solana smart contract.

## Features

- **User Page** (`/`): Connect wallet, select vault, deposit/withdraw tokens, view pending yield
- **Admin Page** (`/admin`): Manage vault settings, update commission, claim fees

## Setup

```bash
cd app
npm install
```

## Configuration

The app connects to different Solana networks based on the `NEXT_PUBLIC_NETWORK` environment variable:

| Value | RPC Endpoint |
|-------|--------------|
| `localhost` (default) | `http://127.0.0.1:8899` |
| `devnet` | `https://api.devnet.solana.com` |
| `mainnet` | `https://api.mainnet-beta.solana.com` |

To change the network, either:
1. Set the environment variable: `NEXT_PUBLIC_NETWORK=devnet npm run dev`
2. Or create a `.env.local` file with `NEXT_PUBLIC_NETWORK=devnet`

## Development

```bash
# Start local Solana validator (in another terminal)
solana-test-validator

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

## Build

```bash
npm run build
npm start
```

## Project Structure

```
src/
├── app/
│   ├── layout.tsx      # Root layout with wallet provider
│   ├── page.tsx        # User deposit/withdraw page
│   ├── admin/page.tsx  # Admin management page
│   └── globals.css     # Tailwind styles
├── components/
│   ├── WalletProvider.tsx
│   ├── WalletButton.tsx
│   ├── VaultSelector.tsx
│   ├── DepositForm.tsx
│   ├── WithdrawForm.tsx
│   └── AdminPanel.tsx
└── lib/
    ├── config.ts       # Network & program config
    ├── program.ts      # Anchor program helpers, PDA derivation
    └── idl.json        # YieldVault program IDL
```

## Tech Stack

- Next.js 14 (App Router)
- `@coral-xyz/anchor` for Solana program interaction
- `@solana/wallet-adapter-react` with Phantom wallet
- Tailwind CSS


