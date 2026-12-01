import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";
import type { ContractTransactionResponse } from "ethers";

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function retryDecrypt<T>(label: string, fn: () => Promise<T>, attempts = 8): Promise<T> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      if (!/not authorized to user decrypt/i.test(msg) && !/temporarily|timeout|ECONNRESET|429/i.test(msg)) {
        throw e;
      }
      const wait = Math.min(20000, 2000 * i);
      console.log(`${label} not ready (attempt ${i}/${attempts}), waiting ${wait}ms`);
      await sleep(wait);
    }
  }
  throw last;
}

async function sendAndWait(
  label: string,
  signer: { address: string; provider: { getTransactionCount: (a: string, tag?: string) => Promise<number> } },
  send: (nonce: number) => Promise<ContractTransactionResponse>,
) {
  const nonce = await signer.provider.getTransactionCount(signer.address, "pending");
  const tx = await send(nonce);
  console.log(`${label} tx ${tx.hash} (nonce ${nonce})`);
  const rec = await tx.wait();
  if (!rec || rec.status !== 1) {
    throw new Error(`${label} failed, status ${rec?.status}`);
  }
  return tx;
}

/**
 * Plays one full round end-to-end (start → open cells → user-decrypt → cash out → public decrypt → settle).
 * Works on the local mock and on Sepolia:
 *   npx hardhat --network sepolia mines:play --risk 1 --cells 12,6,18
 * If an Active round is already open, it is resumed instead of starting a new one.
 */
task("mines:address", "Prints the CipherMines address").setAction(async (_: TaskArguments, hre) => {
  const d = await hre.deployments.get("CipherMines");
  console.log("CipherMines address is " + d.address);
});

task("mines:leaderboard", "Prints the public leaderboard").setAction(async (_: TaskArguments, hre) => {
  const d = await hre.deployments.get("CipherMines");
  const c = await hre.ethers.getContractAt("CipherMines", d.address);
  const rows = await c.getLeaderboard();
  rows.forEach((e, i) => console.log(`${i + 1}. ${e.player}  score=${e.score}  risk=${e.risk}  steps=${e.steps}`));
});

task("mines:play", "Plays a full round and settles it with the KMS proof")
  .addOptionalParam("risk", "0=Low 1=Medium 2=High", "1")
  .addOptionalParam("cells", "comma-separated cells to open (0..24)", "12,6,18")
  .setAction(async (args: TaskArguments, hre) => {
    const { ethers, deployments, fhevm } = hre;
    const { FhevmType } = await import("@fhevm/hardhat-plugin");
    await fhevm.initializeCLIApi();
    const d = await deployments.get("CipherMines");
    const [player] = await ethers.getSigners();
    const game = await ethers.getContractAt("CipherMines", d.address);

    console.log(`player ${player.address} · contract ${d.address}`);

    const existing = await game.getRound(player.address);
    if (Number(existing.status) === 1) {
      console.log(`resuming active round · risk ${existing.risk} · steps ${existing.steps}`);
    } else {
      await sendAndWait("startRound", player, (nonce) => game.connect(player).startRound(Number(args.risk), { nonce }));
      console.log("round started, board sealed");
    }

    async function decryptOutcome(cellLabel: string) {
      const h = await game.getHandles(player.address);
      // Relayer ACL checks can lag a mined allow() by a few seconds on Sepolia.
      const hit = await retryDecrypt(`userDecrypt lastHit (${cellLabel})`, () =>
        fhevm.userDecryptEbool(h.lastHit, d.address, player),
      );
      const score = await retryDecrypt(`userDecrypt score (${cellLabel})`, () =>
        fhevm.userDecryptEuint(FhevmType.euint32, h.score, d.address, player),
      );
      return { hit, score };
    }

    for (const cell of String(args.cells).split(",").map(Number)) {
      const snap = await game.getRound(player.address);
      if ((Number(snap.opened) >>> cell) & 1) {
        const out = await decryptOutcome(`already-open ${cell}`);
        console.log(`cell ${cell} already opened: ${out.hit ? "MINE" : "safe"} · score ${out.score}`);
        if (out.hit) break;
        continue;
      }
      if (Number(snap.status) !== 1) {
        console.log("round is no longer active, stop opening cells");
        break;
      }
      await sendAndWait(`openCell(${cell})`, player, (nonce) => game.connect(player).openCell(cell, { nonce }));
      const out = await decryptOutcome(String(cell));
      console.log(`cell ${cell}: ${out.hit ? "MINE" : "safe"} · score ${out.score}`);
      if (out.hit) break;
    }

    const beforeCash = await game.getRound(player.address);
    if (Number(beforeCash.status) === 1) {
      await sendAndWait("cashOut", player, (nonce) => game.connect(player).cashOut({ nonce }));
    } else {
      console.log(`skip cashOut, status=${beforeCash.status}`);
    }

    const h = await game.getHandles(player.address);
    console.log("requesting public decryption from the KMS…");
    const res = await fhevm.publicDecrypt([h.score, h.board]);
    const tx = await sendAndWait("settle", player, (nonce) =>
      game.connect(player).settle(player.address, res.abiEncodedClearValues, res.decryptionProof, { nonce }),
    );
    const r = await game.getRound(player.address);
    const board = Number(r.revealedBoard);
    console.log(`settled in ${tx.hash}: score ${r.finalScore}`);
    for (let row = 0; row < 5; row++) {
      let line = "";
      for (let col = 0; col < 5; col++) line += (board >>> (row * 5 + col)) & 1 ? " X" : " .";
      console.log(line);
    }
  });
