"use client";

import { useState } from "react";
import { useWallet, useConnection, useAnchorWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { AnchorProvider, Program, BN } from "@coral-xyz/anchor";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from "@solana/spl-token";
import {
  VaultAccount,
  getVaultPda,
  getUserDepositPda,
  getVaultTokenAccountPda,
  parseTokenAmount,
} from "@/lib/program";
import idl from "@/lib/idl.json";

interface Props {
  vault: { pubkey: PublicKey; account: VaultAccount };
  onSuccess: () => void;
}

export default function DepositForm({ vault, onSuccess }: Props) {
  const { publicKey } = useWallet();
  const anchorWallet = useAnchorWallet();
  const { connection } = useConnection();
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create Anchor program instance
  function getProgram(): any {
    if (!anchorWallet) return null;
    const provider = new AnchorProvider(connection, anchorWallet, {
      commitment: "confirmed",
    });
    return new Program(idl as any, provider);
  }

  async function handleDeposit() {
    if (!publicKey || !amount || !anchorWallet) return;

    try {
      setLoading(true);
      setError(null);

      const program = getProgram();
      if (!program) throw new Error("Program not initialized");

      const depositAmount = parseTokenAmount(amount);

      // Get PDAs
      const [vaultPda] = getVaultPda(vault.account.tokenMint);
      const [userDepositPda] = getUserDepositPda(vaultPda, publicKey);
      const [vaultTokenAccount] = getVaultTokenAccountPda(vaultPda);
      const userTokenAccount = await getAssociatedTokenAddress(
        vault.account.tokenMint,
        publicKey
      );

      // Use Anchor to call the instruction
      const tx = await program.methods
        .deposit(new BN(depositAmount.toString()))
        .accounts({
          user: publicKey,
          vault: vaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: userTokenAccount,
          vaultTokenAccount: vaultTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      console.log("Deposit tx:", tx);

      setAmount("");
      onSuccess();
    } catch (err: any) {
      console.error("Deposit failed:", err);
      const errorMsg = err.logs ? err.logs.join("\n") : err.message;
      setError(errorMsg || "Deposit failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-vault-muted text-sm mb-2">
          Amount to Deposit
        </label>
        <div className="relative">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full bg-vault-bg border border-vault-border rounded-lg px-4 py-3 text-vault-text placeholder-vault-muted focus:outline-none focus:border-vault-accent"
            disabled={loading}
          />
          <button
            onClick={() => setAmount("100")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-vault-accent hover:text-vault-accentHover"
          >
            MAX
          </button>
        </div>
      </div>

      {error && (
        <p className="text-red-400 text-sm bg-red-400/10 rounded-lg px-4 py-2 whitespace-pre-wrap break-all">
          {error}
        </p>
      )}

      <button
        onClick={handleDeposit}
        disabled={!publicKey || !amount || loading}
        className="w-full bg-vault-accent hover:bg-vault-accentHover disabled:bg-vault-border disabled:cursor-not-allowed text-vault-bg font-semibold py-3 rounded-lg transition-colors"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Depositing...
          </span>
        ) : !publicKey ? (
          "Connect Wallet"
        ) : (
          "Deposit"
        )}
      </button>
    </div>
  );
}
