"use client";

import { useState } from "react";
import { useWallet, useConnection, useAnchorWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from "@solana/spl-token";
import {
  VaultAccount,
  getVaultPda,
  getVaultTokenAccountPda,
  formatTokenAmount,
} from "@/lib/program";
import idl from "@/lib/idl.json";

interface Props {
  vault: { pubkey: PublicKey; account: VaultAccount };
  onSuccess: () => void;
}

export default function AdminPanel({ vault, onSuccess }: Props) {
  const { publicKey } = useWallet();
  const anchorWallet = useAnchorWallet();
  const { connection } = useConnection();
  const [newCommission, setNewCommission] = useState("");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isAdmin = publicKey?.equals(vault.account.admin);

  // Create Anchor program instance
  function getProgram(): any {
    if (!anchorWallet) return null;
    const provider = new AnchorProvider(connection, anchorWallet, {
      commitment: "confirmed",
    });
    return new Program(idl as any, provider);
  }

  async function handleUpdateCommission() {
    if (!publicKey || !newCommission || !anchorWallet) return;

    try {
      setLoading("commission");
      setError(null);
      setSuccess(null);

      const program = getProgram();
      if (!program) throw new Error("Program not initialized");

      const commissionBps = Math.round(parseFloat(newCommission) * 100);
      if (commissionBps < 0 || commissionBps > 5000) {
        throw new Error("Commission must be between 0% and 50%");
      }

      const [vaultPda] = getVaultPda(vault.account.tokenMint);

      // Use Anchor to call the instruction
      const tx = await program.methods
        .updateCommission(commissionBps)
        .accounts({
          admin: publicKey,
          vault: vaultPda,
        })
        .rpc();

      console.log("Update commission tx:", tx);

      setNewCommission("");
      setSuccess("Commission updated successfully!");
      onSuccess();
    } catch (err: any) {
      console.error("Update commission failed:", err);
      const errorMsg = err.logs ? err.logs.join("\n") : err.message;
      setError(errorMsg || "Failed to update commission");
    } finally {
      setLoading(null);
    }
  }

  async function handleClaimCommission() {
    if (!publicKey || !anchorWallet) return;

    try {
      setLoading("claim");
      setError(null);
      setSuccess(null);

      const program = getProgram();
      if (!program) throw new Error("Program not initialized");

      const [vaultPda] = getVaultPda(vault.account.tokenMint);
      const [vaultTokenAccount] = getVaultTokenAccountPda(vaultPda);
      const adminTokenAccount = await getAssociatedTokenAddress(
        vault.account.tokenMint,
        publicKey
      );

      // Use Anchor to call the instruction
      const tx = await program.methods
        .claimAdminCommission()
        .accounts({
          admin: publicKey,
          vault: vaultPda,
          vaultTokenAccount: vaultTokenAccount,
          adminTokenAccount: adminTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      console.log("Claim commission tx:", tx);

      setSuccess("Commission claimed successfully!");
      onSuccess();
    } catch (err: any) {
      console.error("Claim commission failed:", err);
      const errorMsg = err.logs ? err.logs.join("\n") : err.message;
      setError(errorMsg || "Failed to claim commission");
    } finally {
      setLoading(null);
    }
  }

  if (!publicKey) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6 text-center">
        <p className="text-vault-muted">Connect your wallet to manage vaults</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="bg-vault-card border border-yellow-500/50 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-yellow-500/20 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-yellow-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <div>
            <p className="font-semibold text-yellow-500">Not Vault Admin</p>
            <p className="text-vault-muted text-sm">
              Your wallet is not the admin of this vault
            </p>
          </div>
        </div>
        <div className="bg-vault-bg rounded-lg p-4">
          <p className="text-vault-muted text-sm">
            <span className="font-semibold">Current Admin:</span>{" "}
            <span className="font-mono">
              {vault.account.admin.toBase58().slice(0, 8)}...
              {vault.account.admin.toBase58().slice(-8)}
            </span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Vault Overview */}
      <div className="bg-vault-card border border-vault-accent/50 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-full bg-vault-accent/20 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-vault-accent"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
              />
            </svg>
          </div>
          <div>
            <p className="font-semibold text-vault-accent">Vault Admin</p>
            <p className="text-vault-muted text-sm">You control this vault</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-vault-bg rounded-lg p-4">
            <p className="text-vault-muted text-sm">Total Deposits</p>
            <p className="text-xl font-bold">
              {formatTokenAmount(vault.account.totalDeposits)}
            </p>
          </div>
          <div className="bg-vault-bg rounded-lg p-4">
            <p className="text-vault-muted text-sm">Current Commission</p>
            <p className="text-xl font-bold">
              {(vault.account.adminCommissionBps / 100).toFixed(1)}%
            </p>
          </div>
          <div className="bg-vault-bg rounded-lg p-4">
            <p className="text-vault-muted text-sm">Pending Commission</p>
            <p className="text-xl font-bold text-vault-accent">
              {formatTokenAmount(vault.account.pendingAdminCommission)}
            </p>
          </div>
          <div className="bg-vault-bg rounded-lg p-4">
            <p className="text-vault-muted text-sm">Deployed to Kamino</p>
            <p className="text-xl font-bold">
              {formatTokenAmount(vault.account.deployedToKamino)}
            </p>
          </div>
        </div>
      </div>

      {/* Update Commission */}
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <h3 className="font-semibold mb-4">Update Commission Rate</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-vault-muted text-sm mb-2">
              New Commission (%)
            </label>
            <input
              type="number"
              value={newCommission}
              onChange={(e) => setNewCommission(e.target.value)}
              placeholder="0.0 - 50.0"
              min="0"
              max="50"
              step="0.1"
              className="w-full bg-vault-bg border border-vault-border rounded-lg px-4 py-3 text-vault-text placeholder-vault-muted focus:outline-none focus:border-vault-accent"
              disabled={loading === "commission"}
            />
            <p className="text-vault-muted text-xs mt-2">
              Maximum commission is 50%. Current:{" "}
              {(vault.account.adminCommissionBps / 100).toFixed(1)}%
            </p>
          </div>
          <button
            onClick={handleUpdateCommission}
            disabled={!newCommission || loading === "commission"}
            className="w-full bg-vault-accent hover:bg-vault-accentHover disabled:bg-vault-border disabled:cursor-not-allowed text-vault-bg font-semibold py-3 rounded-lg transition-colors"
          >
            {loading === "commission" ? "Updating..." : "Update Commission"}
          </button>
        </div>
      </div>

      {/* Claim Commission */}
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <h3 className="font-semibold mb-4">Claim Commission</h3>
        <div className="flex items-center justify-between mb-4">
          <span className="text-vault-muted">Available to Claim</span>
          <span className="text-2xl font-bold text-vault-accent">
            {formatTokenAmount(vault.account.pendingAdminCommission)}
          </span>
        </div>
        <button
          onClick={handleClaimCommission}
          disabled={
            vault.account.pendingAdminCommission.isZero() || loading === "claim"
          }
          className="w-full bg-vault-border hover:bg-vault-muted/20 disabled:bg-vault-border disabled:cursor-not-allowed text-vault-text font-semibold py-3 rounded-lg transition-colors border border-vault-border"
        >
          {loading === "claim" ? "Claiming..." : "Claim Commission"}
        </button>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/50 rounded-xl p-4">
          <p className="text-red-400 whitespace-pre-wrap break-all">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-vault-accent/10 border border-vault-accent/50 rounded-xl p-4">
          <p className="text-vault-accent">{success}</p>
        </div>
      )}
    </div>
  );
}
