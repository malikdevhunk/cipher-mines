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

## Live deployment (1 Dec 2026)

- Contract:
  [`0x092001A9893F041ed811D602faF73064F039B544`](https://sepolia.etherscan.io/address/0x092001A9893F041ed811D602faF73064F039B544)
- Deploy transaction:
  [`0x5f5a4bcb2250fc24e78808b938dfbaab6c10dd636c1da8c5798798de6ff2e809`](https://sepolia.etherscan.io/tx/0x5f5a4bcb2250fc24e78808b938dfbaab6c10dd636c1da8c5798798de6ff2e809)
- Verified FHEVM coprocessor config: ACL `0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D`, executor
  `0x92C920834Ec8941d2C77D188936E1f7A6f49c127`, KMS verifier `0xbE0E383937d564D7FF0BC3b46c51f0bF8d5C311A`.
- Sample round (Medium risk, cells 12, 6, 18 — all safe, verified score 18):
  - startRound:
    [`0x991abc7222c311fbdc83524ae1ffafa7f7766f333495b8c3a5a2d16e3b4d8093`](https://sepolia.etherscan.io/tx/0x991abc7222c311fbdc83524ae1ffafa7f7766f333495b8c3a5a2d16e3b4d8093)
  - openCell(12):
    [`0x7d9adcd75bf96c25193c9f2670b8d4e7615f01e7963da9e2671492b8b5b77507`](https://sepolia.etherscan.io/tx/0x7d9adcd75bf96c25193c9f2670b8d4e7615f01e7963da9e2671492b8b5b77507)
  - openCell(6):
    [`0x22e17f6a59fef8477d9bd00e93c8c2bba98e6343a3313f72d59cca51b40b0d35`](https://sepolia.etherscan.io/tx/0x22e17f6a59fef8477d9bd00e93c8c2bba98e6343a3313f72d59cca51b40b0d35)
  - openCell(18):
    [`0x335877f44a450a757eac1f0acf734f6b33528d0df54f2c85e9f068eb8b90b0b3`](https://sepolia.etherscan.io/tx/0x335877f44a450a757eac1f0acf734f6b33528d0df54f2c85e9f068eb8b90b0b3)
  - cashOut:
    [`0xf753b5c9cd97ba9cd5dac537ea29231585dfa18bd341dde84da018742f0f8cb0`](https://sepolia.etherscan.io/tx/0xf753b5c9cd97ba9cd5dac537ea29231585dfa18bd341dde84da018742f0f8cb0)
  - settle (KMS proof, score 18):
    [`0xc472a1dca4a2a36b4d9652dfa90377ec0db73165389003db05b781b5022432ff`](https://sepolia.etherscan.io/tx/0xc472a1dca4a2a36b4d9652dfa90377ec0db73165389003db05b781b5022432ff)
