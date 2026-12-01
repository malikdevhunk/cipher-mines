import { existsSync, readFileSync } from "node:fs";

import "@fhevm/hardhat-plugin";
import "@nomicfoundation/hardhat-chai-matchers";
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-verify";
import "@typechain/hardhat";
import "hardhat-deploy";
import "hardhat-gas-reporter";
import type { HardhatUserConfig } from "hardhat/config";
import { vars } from "hardhat/config";
import "solidity-coverage";

import "./tasks/accounts";
import "./tasks/CipherMines";

// Run 'npx hardhat vars setup' to see the list of variables that need to be set

const MNEMONIC: string = vars.get("MNEMONIC", "test test test test test test test test test test test junk");
const INFURA_API_KEY: string = vars.get("INFURA_API_KEY", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz");
const INFURA_PLACEHOLDER = "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz";

/** Prefer a dedicated key file (ZAMA_WALLET_KEY_FILE). Never log the contents. */
function sepoliaAccounts(): { mnemonic: string; path: string; count: number } | string[] {
  const keyFile = process.env.ZAMA_WALLET_KEY_FILE;
  if (keyFile && existsSync(keyFile)) {
    const raw = readFileSync(keyFile, "utf8").trim();
    if (raw.includes(" ")) {
      return { mnemonic: raw, path: "m/44'/60'/0'/0/", count: 1 };
    }
    if (raw.length >= 64) {
      return [raw.startsWith("0x") ? raw : `0x${raw}`];
    }
  }
  return {
    mnemonic: MNEMONIC,
    path: "m/44'/60'/0'/0/",
    count: 10,
  };
}

const SEPOLIA_RPC_URL =
  process.env.SEPOLIA_RPC_URL ||
  (INFURA_API_KEY && INFURA_API_KEY !== INFURA_PLACEHOLDER
    ? `https://sepolia.infura.io/v3/${INFURA_API_KEY}`
    : "https://ethereum-sepolia-rpc.publicnode.com");

const config: HardhatUserConfig = {
  defaultNetwork: "hardhat",
  namedAccounts: {
    deployer: 0,
  },
  etherscan: {
    apiKey: {
      sepolia: vars.get("ETHERSCAN_API_KEY", ""),
    },
  },
  gasReporter: {
    currency: "USD",
    enabled: process.env.REPORT_GAS ? true : false,
    excludeContracts: [],
  },
  networks: {
    hardhat: {
      accounts: {
        mnemonic: MNEMONIC,
      },
      chainId: 31337,
    },
    anvil: {
      accounts: {
        mnemonic: MNEMONIC,
        path: "m/44'/60'/0'/0/",
        count: 10,
      },
      chainId: 31337,
      url: "http://localhost:8545",
    },
    sepolia: {
      accounts: sepoliaAccounts(),
      chainId: 11155111,
      url: SEPOLIA_RPC_URL,
      // Sepolia eth_gasPrice is often a few wei, but inclusion tips are ~0.1–0.2 gwei.
      // 1 gwei stays cheap (a 2.5M-gas deploy is 0.0025 ETH) and avoids stuck txs.
      gasPrice: 1_000_000_000,
    },
  },
  paths: {
    artifacts: "./artifacts",
    cache: "./cache",
    sources: "./contracts",
    tests: "./test",
  },
  solidity: {
    version: "0.8.27",
    settings: {
      metadata: {
        // Not including the metadata hash
        // https://github.com/paulrberg/hardhat-template/issues/31
        bytecodeHash: "none",
      },
      // Disable the optimizer when debugging
      // https://hardhat.org/hardhat-network/#solidity-optimizer-support
      optimizer: {
        enabled: true,
        runs: 800,
      },
      evmVersion: "cancun",
    },
  },
  typechain: {
    outDir: "types",
    target: "ethers-v6",
  },
};

export default config;
