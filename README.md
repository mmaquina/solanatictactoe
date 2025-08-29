# On-Chain Tic Tac Toe (Next.js + Solana)

A browser-based Tic Tac Toe game where all game actions are signed by the user and recorded on the Solana blockchain using the Memo program. There is no backend or database.

## Features

- Solana wallet connection and authorization (Phantom, Solflare)
- Create a game or join with a Game ID
- Move authentication and signing (each action submitted as a Memo transaction)
- Real-time updates by subscribing to on-chain Memo logs
- Game history view (shows parsed on-chain actions)
- Modern, light theme with a centered board and top navigation bar

## How it works

- When you create/join/make a move, the app builds a transaction with a single Memo instruction.
- Memo format: `T3|v1|<action>|<gameId>|...`
  - Create: `T3|v1|create|<gameId>|<creatorPubkey>`
  - Join: `T3|v1|join|<gameId>|<joinerPubkey>`
  - Move: `T3|v1|move|<gameId>|<cellIndex>|<X|O>|<playerPubkey>`
- The app subscribes to the Memo program logs and updates the game state in real-time when memos matching the current Game ID are observed.
- History panel shows the ordered list of parsed on-chain actions.

## Environment Configuration

Set the environment variables using `.env` (see `.env.example`):

- `NEXT_PUBLIC_SOLANA_RPC_URL`: RPC endpoint (e.g., `https://api.devnet.solana.com`)
- `NEXT_PUBLIC_SOLANA_CLUSTER`: `mainnet-beta` | `testnet` | `devnet` | `custom`

Note: For production use, always set your own RPC endpoint and cluster explicitly.

## Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy env example and set your values:
   ```bash
   cp .env.example .env
   # Edit .env as needed
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Open http://localhost:3000 to play.

## Notes

- This app uses the Solana Memo program (no custom program) to record game actions on-chain, enabling a fully client-side architecture.
- Real-time history is based on a logs subscription; initial history is best-effort and may be limited to the user's recent transactions unless both players’ addresses are discovered via parsed memos.

## License

MIT
