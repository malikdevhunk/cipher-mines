# Sepolia deployment

## What you need

- A **fresh, dedicated deployer wallet** (do not reuse a personal or prize wallet). Store its private key (or mnemonic)
  in a `chmod 600` file outside the repo, then point Hardhat at it:

  ```bash
  export ZAMA_WALLET_KEY_FILE=/absolute/path/to/keyfile
  ```

  The file is read at runtime and is never logged. Alternatively, `npx hardhat vars set MNEMONIC` still works if you are
  using a mnemonic instead of a single key.

- About **0.05 Sepolia ETH** on that account. Deploying uses about 1.9 M gas. A full round (start, three cells, cash
  out, settle) uses about 1.7 M gas.
- An RPC URL is optional. The default is the public endpoint `https://ethereum-sepolia-rpc.publicnode.com`. To override
  it, set `SEPOLIA_RPC_URL`, or `npx hardhat vars set INFURA_API_KEY` to use Infura.
- Optional: `npx hardhat vars set ETHERSCAN_API_KEY` to verify the source.

## Steps

```bash
export ZAMA_WALLET_KEY_FILE=/absolute/path/to/keyfile
# optional: export SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com

npm run compile
npm run deploy:sepolia
npx hardhat verify --network sepolia <ADDRESS>
npx hardhat --network sepolia mines:play --risk 1 --cells 12,6,18
```

Then point the frontend at the contract:

```bash
gh variable set CONTRACT_ADDRESS --body <ADDRESS>
gh workflow run pages.yml
```

Players need a little Sepolia ETH in their own wallet to play (each move is a transaction).
