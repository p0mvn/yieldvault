"use client";

import { useState, useEffect } from "react";
import { useWallet, useConnection, useAnchorWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {
  VaultConfigAccount,
  fetchVaultConfig,
  getVaultConfigPda,
  getVaultPda,
  getVaultTokenAccountPda,
  getConnection,
  fetchAllVaults,
} from "@/lib/program";
import idl from "@/lib/idl.json";

interface Props {
  onVaultCreated: () => void;
}

export default function CreateVault({ onVaultCreated }: Props) {
  const { publicKey } = useWallet();
  const anchorWallet = useAnchorWallet();
  const { connection } = useConnection();
  const [config, setConfig] = useState<VaultConfigAccount | null>(null);
  const [existingVaultMints, setExistingVaultMints] = useState<Set<string>>(
    new Set()
  );
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedMint, setSelectedMint] = useState<string>("");
  const [commissionBps, setCommissionBps] = useState("10"); // Default 10%

  // Create Anchor program instance
  function getProgram(): any {
    if (!anchorWallet) return null;
    const provider = new AnchorProvider(connection, anchorWallet, {
      commitment: "confirmed",
    });
    return new Program(idl as any, provider);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const conn = getConnection();

      // Fetch config first - this is required
      const configData = await fetchVaultConfig(conn);
      setConfig(configData);

      // Try to fetch existing vaults, but don't fail if this doesn't work
      try {
        const vaults = await fetchAllVaults(conn);
        setExistingVaultMints(
          new Set(vaults.map((v) => v.account.tokenMint.toBase58()))
        );
      } catch (err) {
        console.warn("Could not fetch existing vaults:", err);
        // Continue anyway - user can still create vaults
      }
    } catch (err) {
      console.error("Failed to load config:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateVault() {
    if (!publicKey || !selectedMint || !anchorWallet) return;

    try {
      setActionLoading(true);
      setError(null);
      setSuccess(null);

      const program = getProgram();
      if (!program) throw new Error("Program not initialized");

      const commission = Math.round(parseFloat(commissionBps) * 100);
      if (commission < 0 || commission > 5000) {
        throw new Error("Commission must be between 0% and 50%");
      }

      const tokenMint = new PublicKey(selectedMint);
      const [vaultConfigPda] = getVaultConfigPda();
      const [vaultPda] = getVaultPda(tokenMint);
      const [vaultTokenAccount] = getVaultTokenAccountPda(vaultPda);

      // Use Anchor to call the instruction
      const tx = await program.methods
        .initializeVault(commission)
        .accounts({
          admin: publicKey,
          vaultConfig: vaultConfigPda,
          tokenMint: tokenMint,
          vault: vaultPda,
          vaultTokenAccount: vaultTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      console.log("Create vault tx:", tx);

      setSelectedMint("");
      setSuccess("Vault created successfully! You are the vault admin.");
      await loadData();
      onVaultCreated();
    } catch (err: any) {
      console.error("Create vault failed:", err);
      setError(err.message || "Failed to create vault");
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-vault-border rounded w-32" />
          <div className="h-10 bg-vault-border rounded" />
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <p className="text-vault-muted text-center">
          Initialize the protocol first to create vaults
        </p>
      </div>
    );
  }

  // Filter out mints that already have vaults
  const availableMints = config.whitelistedMints.filter(
    (mint) => !existingVaultMints.has(mint.toBase58())
  );

  if (config.whitelistedMints.length === 0) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <p className="text-vault-muted text-center">
          No tokens whitelisted yet. Add tokens to the whitelist first.
        </p>
      </div>
    );
  }

  if (availableMints.length === 0) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <div className="flex items-center gap-3">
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
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <div>
            <p className="font-semibold">All Vaults Created</p>
            <p className="text-vault-muted text-sm">
              Vaults exist for all whitelisted tokens
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-vault-card border border-vault-border rounded-xl p-6">
      <h3 className="font-semibold mb-4">Create New Vault</h3>

      {!publicKey ? (
        <p className="text-vault-muted text-center py-4">
          Connect wallet to create a vault
        </p>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="block text-vault-muted text-sm mb-2">
              Select Token
            </label>
            <select
              value={selectedMint}
              onChange={(e) => setSelectedMint(e.target.value)}
              className="w-full bg-vault-bg border border-vault-border rounded-lg px-4 py-3 text-vault-text focus:outline-none focus:border-vault-accent"
              disabled={actionLoading}
            >
              <option value="">Choose a whitelisted token...</option>
              {availableMints.map((mint) => (
                <option key={mint.toBase58()} value={mint.toBase58()}>
                  {mint.toBase58().slice(0, 8)}...{mint.toBase58().slice(-8)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-vault-muted text-sm mb-2">
              Admin Commission (%)
            </label>
            <input
              type="number"
              value={commissionBps}
              onChange={(e) => setCommissionBps(e.target.value)}
              placeholder="10"
              min="0"
              max="50"
              step="0.1"
              className="w-full bg-vault-bg border border-vault-border rounded-lg px-4 py-3 text-vault-text placeholder-vault-muted focus:outline-none focus:border-vault-accent"
              disabled={actionLoading}
            />
            <p className="text-vault-muted text-xs mt-2">
              Max 50%. You'll earn this % of all yield generated.
            </p>
          </div>

          <button
            onClick={handleCreateVault}
            disabled={!selectedMint || actionLoading}
            className="w-full bg-vault-accent hover:bg-vault-accentHover disabled:bg-vault-border disabled:cursor-not-allowed text-vault-bg font-semibold py-3 rounded-lg transition-colors"
          >
            {actionLoading ? "Creating Vault..." : "Create Vault"}
          </button>
        </div>
      )}

      {/* Status Messages */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/50 rounded-xl p-4 mt-4">
          <p className="text-red-400">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-vault-accent/10 border border-vault-accent/50 rounded-xl p-4 mt-4">
          <p className="text-vault-accent">{success}</p>
        </div>
      )}
    </div>
  );
}

