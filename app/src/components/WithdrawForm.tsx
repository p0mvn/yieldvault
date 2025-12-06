"use client";

import { useState } from "react";
import { useWallet, useConnection, useAnchorWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider, Program, BN } from "@coral-xyz/anchor";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from "@solana/spl-token";
import {
  VaultAccount,
  UserDepositAccount,
  getVaultPda,
  getUserDepositPda,
  getVaultTokenAccountPda,
  parseTokenAmount,
  formatTokenAmount,
  calculateTotalClaimable,
} from "@/lib/program";
import idl from "@/lib/idl.json";

interface Props {
  vault: { pubkey: PublicKey; account: VaultAccount };
  userDeposit: UserDepositAccount | null;
  onSuccess: () => void;
}

export default function WithdrawForm({ vault, userDeposit, onSuccess }: Props) {
  const { publicKey } = useWallet();
  const anchorWallet = useAnchorWallet();
  const { connection } = useConnection();
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalClaimable = userDeposit
    ? calculateTotalClaimable(userDeposit, vault.account)
    : null;

  // Create Anchor program instance
  function getProgram(): any {
    if (!anchorWallet) return null;
    const provider = new AnchorProvider(connection, anchorWallet, {
      commitment: "confirmed",
    });
    return new Program(idl as any, provider);
  }

  async function handleWithdraw() {
    if (!publicKey || !amount || !anchorWallet) return;

    try {
      setLoading(true);
      setError(null);

      const program = getProgram();
      if (!program) throw new Error("Program not initialized");

      const withdrawAmount = parseTokenAmount(amount);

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
        .withdraw(new BN(withdrawAmount.toString()))
        .accounts({
          user: publicKey,
          vault: vaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: userTokenAccount,
          vaultTokenAccount: vaultTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      console.log("Withdraw tx:", tx);

      setAmount("");
      onSuccess();
    } catch (err: any) {
      console.error("Withdraw failed:", err);
      const errorMsg = err.logs ? err.logs.join("\n") : err.message;
      setError(errorMsg || "Withdrawal failed");
    } finally {
      setLoading(false);
    }
  }

  function handleMax() {
    if (totalClaimable) {
      setAmount(formatTokenAmount(totalClaimable));
    }
  }

  const hasDeposit = userDeposit && !userDeposit.depositedAmount.isZero();

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-vault-muted text-sm mb-2">
          Amount to Withdraw
        </label>
        <div className="relative">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full bg-vault-bg border border-vault-border rounded-lg px-4 py-3 text-vault-text placeholder-vault-muted focus:outline-none focus:border-vault-accent"
            disabled={loading || !hasDeposit}
          />
          {hasDeposit && (
            <button
              onClick={handleMax}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-vault-accent hover:text-vault-accentHover"
            >
              MAX
            </button>
          )}
        </div>
        {totalClaimable && (
          <p className="text-vault-muted text-xs mt-2">
            Available: {formatTokenAmount(totalClaimable)} tokens
          </p>
        )}
      </div>

      {error && (
        <p className="text-red-400 text-sm bg-red-400/10 rounded-lg px-4 py-2 whitespace-pre-wrap break-all">
          {error}
        </p>
      )}

      <button
        onClick={handleWithdraw}
        disabled={!publicKey || !amount || loading || !hasDeposit}
        className="w-full bg-vault-border hover:bg-vault-muted/20 disabled:bg-vault-border disabled:cursor-not-allowed text-vault-text font-semibold py-3 rounded-lg transition-colors border border-vault-border"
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
            Withdrawing...
          </span>
        ) : !publicKey ? (
          "Connect Wallet"
        ) : !hasDeposit ? (
          "No Deposit"
        ) : (
          "Withdraw"
        )}
      </button>
    </div>
  );
}
