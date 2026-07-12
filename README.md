# Stellar Live Poll — Level 2 (Yellow Belt)

A **Soroban smart contract** + **React frontend** application built on the Stellar Testnet that enables live decentralized voting with multi-wallet support.

Built for the **Stellar Journey to Mastery — Level 2 (Yellow Belt)** program.

---

## Features

- **Multi-Wallet Support** — Connect via Freighter, LOBSTR, xBull, Albedo, Hana, Rabet, Ledger, Trezor, WalletConnect and more
- **StellarWalletsKit v2** — Unified wallet modal with automatic wallet detection via `@creit.tech/stellar-wallets-kit` v2.5
- **Soroban Smart Contract** — On-chain voting with Rust contract on Soroban Testnet (Soroban SDK v22)
- **Vote Casting** — Users cast "Yes" or "No" votes via Soroban `invokeHostFunction` with unit enum encoding
- **Live Results** — Real-time vote counts displayed with a progress bar; polled every 4 seconds
- **Real-Time Events** — `getEvents` subscription for live `poll_event` updates via Soroban RPC
- **Double-Vote Prevention** — Contract enforces one vote per address with persistent `Map<Address, bool>` storage
- **Transaction Simulation** — `simulateTransaction` + `isSimulationSuccess` validates transaction before signing
- **Transaction Status Tracking** — Visual indicator for Pending / Confirmed / Failed states with animated dot
- **Error Handling** — 3 error types: wallet not found, transaction rejected, insufficient balance
- **Stellar Expert Link** — Clickable link to view completed transaction on Stellar Explorer

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Smart Contract** | Rust + Soroban SDK v22 |
| **Frontend** | Vite + React 19 |
| **Styling** | Plain CSS (dark purple gradient theme) |
| **Multi-Wallet** | `@creit.tech/stellar-wallets-kit` v2.5 |
| **RPC** | `@stellar/stellar-sdk` v16 (`soroban-testnet.stellar.org`) |
| **Network** | Stellar Testnet + Soroban Testnet |

---

## Prerequisites

- **Node.js** v18+
- **Rust** + `wasm32-unknown-unknown` target
- **Stellar CLI** v27 — install via `@stellar/stellar-cli`
- **A Stellar Wallet** — Freighter, LOBSTR, xBull, Albedo, or any supported wallet (Testnet mode)

---

## Getting Started

### 1. Clone

```bash
git clone https://github.com/eylulssat/stellar-poll.git
cd stellar-poll/task2
```

### 2. Smart Contract

```bash
# Compile
cd contracts/vote
cargo build --target wasm32-unknown-unknown --release

# Optimize
stellar contract optimize \
  --wasm target/wasm32-unknown-unknown/release/vote_contract.wasm

# Run tests
cargo test
```

### 3. Deploy Contract

```bash
# Create identity (first time only — auto-funded via Friendbot)
stellar keys generate my-key --network testnet

# Deploy
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/vote_contract.optimized.wasm \
  --source my-key \
  --network testnet
```

Take note of the **Contract ID** returned by the deploy command.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 5. Update Contract ID

Open `frontend/src/App.jsx` line 11 and replace `YOUR_CONTRACT_ID_HERE` with the deployed contract ID:

```js
const CONTRACT_ID = 'CBI2BU...YOUR_DEPLOYED_CONTRACT_ID';
```

---

## Usage

1. Open [http://localhost:5173](http://localhost:5173)
2. Click **Connect Wallet** — the StellarWalletsKit modal opens showing all available wallets
3. Pick a wallet (Freighter, LOBSTR, xBull, etc.) and approve the connection
4. View live poll results with the progress bar
5. Click **Yes** or **No** to vote
6. Confirm the transaction in your wallet
7. Transaction status changes: **Pending...** → **Confirmed** with a link to Stellar Expert
8. After voting, clicking again shows **"You have already voted!"**

---

## Smart Contract Methods

| Method | Parameters | Returns | Description |
|---|---|---|---|
| `get_votes()` | — | `VoteResult { yes_count, no_count }` | Returns current Yes/No totals |
| `vote(voter, option)` | `Address`, `VoteOption` (Yes/No) | `VoteResult` | Casts a vote, emits `poll` event, prevents double-vote |
| `reset()` | — | — | Resets poll storage (dev only) |

### Contract Storage

| Key | Type | Purpose |
|---|---|---|
| `VOTES` | `Map<String, u64>` | Stores `{"yes": N, "no": N}` |
| `VOTERS` | `Map<Address, bool>` | Tracks addresses that have voted |

---

## Error Handling

| Error Type | Trigger | UI Message |
|---|---|---|
| **Wallet Not Found** | No wallet extension detected | `"No Stellar wallet found."` |
| **Transaction Rejected** | User declines/cancels in wallet | `"Transaction cancelled."` |
| **Insufficient Balance** | Account lacks XLM for fees | `"Insufficient balance. Fund with Testnet XLM."` |
| **Already Voted** | Duplicate vote attempt | `"You have already voted!"` |

---

## Project Structure

```
task2/
├── .env
├── .gitignore
├── package.json
├── README.md
├── screenshots/
│   ├── 1.png                    # Step 1: Initial (Connect Wallet)
│   ├── 2.png                    # Step 2: Wallet selection modal
│   ├── 3.png                    # Step 3: Main screen (connected, ready to vote)
│   ├── 4.png                    # Step 4: Voting (transaction in progress)
│   ├── 5.png                    # Step 5: Vote confirmed
│   └── 6.png                    # Step 6: Already voted
├── scripts/
│   ├── compile.sh
│   └── test-contract.sh
├── contracts/
│   └── vote/
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs           # Smart contract
│           └── test.rs          # Contract tests
└── frontend/
    ├── .oxlintrc.json
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx              # Multi-wallet poll frontend
        └── App.css              # Dark theme styles
```

---

## Deployed Contract

| Field | Value |
|---|---|
| **Network** | Stellar Testnet |
| **Contract ID** | `CBI2BUCSDATHSNKVSLICSXNH3RHY4Y7KIRKVY2NEGLIAOTJ4UBGZMUSK` |
| **Transaction Hash** | `b8cbdd4cdca5e3e59ddc873db7bc09d8adc8769c608f43205655bb7f143f3168` |
| **Voter Address** | `GDVY6XZUE3RIFT5HL7IRSVQE3URUM3K5F2EEPWYYV4KWC6NDCF6KPOBM` |

---

## Screenshots

### 1. Initial Screen (Connect Wallet)
![Initial Screen](screenshots/1.png)
*Dark-themed landing page with "Connect Wallet" button and poll question.*

### 2. Wallet Selection Modal
![Wallet Selection](screenshots/2.png)
*StellarWalletsKit modal showing all available wallets (Freighter, LOBSTR, xBull, Albedo, etc.).*

### 3. Main Screen (Connected)
![Main Screen](screenshots/3.png)
*Wallet badge showing connected wallet name + address, progress bar, and Yes/No vote buttons.*

### 4. Voting in Progress
![Voting](screenshots/4.png)
*Transaction status indicator showing "Pending..." with animated yellow dot while processing.*

### 5. Vote Confirmed
![Vote Confirmed](screenshots/5.png)
*"Vote recorded!" message with green "Confirmed" status, Stellar Expert tx link, and poll updates.*

### 6. Already Voted
![Already Voted](screenshots/6.png)
*"You have already voted!" message when attempting to vote again. Contract prevents duplicate votes.*

---

## License

MIT
